import dns from "node:dns/promises";
import net from "node:net";
import type { FastifyReply, FastifyRequest } from "fastify";
import { extractClientIp } from "./client-security.js";

/**
 * Memory-bounded sliding-window rate limiter (zero external dependencies).
 */
interface BucketState {
  count: number;
  resetAt: number;
}

const rateBuckets = new Map<string, BucketState>();
const MAX_BUCKETS = 20_000;

function pruneExpiredBuckets(now: number): void {
  if (rateBuckets.size < MAX_BUCKETS) return;
  for (const [k, v] of rateBuckets) {
    if (v.resetAt <= now) {
      rateBuckets.delete(k);
    }
  }
  // Hard cap safeguard against memory exhaustion under DDoS
  if (rateBuckets.size >= MAX_BUCKETS) {
    rateBuckets.clear();
  }
}

export function checkRateLimit(
  key: string,
  max: number,
  windowMs: number,
  now = Date.now()
): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
  pruneExpiredBuckets(now);
  const existing = rateBuckets.get(key);

  if (!existing || existing.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return {
      allowed: true,
      remaining: Math.max(0, max - 1),
      retryAfterSeconds: Math.ceil(windowMs / 1000),
    };
  }

  existing.count += 1;
  const remaining = Math.max(0, max - existing.count);
  const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
  return {
    allowed: existing.count <= max,
    remaining,
    retryAfterSeconds,
  };
}

export function createRateLimitHook(options: {
  bucket: string;
  max: number;
  windowMs: number;
  keySuffix?: (request: FastifyRequest) => string;
}) {
  return async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const ip = extractClientIp(request);
    const suffix = options.keySuffix ? `:${options.keySuffix(request)}` : "";
    const key = `${options.bucket}:${ip}${suffix}`;
    const result = checkRateLimit(key, options.max, options.windowMs);

    reply.header("X-RateLimit-Limit", String(options.max));
    reply.header("X-RateLimit-Remaining", String(result.remaining));

    if (!result.allowed) {
      reply.header("Retry-After", String(result.retryAfterSeconds));
      return reply.status(429).send({
        error: "RATE_LIMITED",
        retryAfterSeconds: result.retryAfterSeconds,
        message: "Too many requests. Please wait before trying again.",
      });
    }
  };
}

/**
 * SSRF protection for outgoing webhooks: blocks non-HTTP(S), localhost, cloud metadata,
 * and private/reserved IPv4 & IPv6 ranges (including DNS rebinding checks).
 */
export function isPrivateOrReservedIp(ipRaw: string): boolean {
  let ip = ipRaw.trim().toLowerCase();
  if (ip.startsWith("::ffff:")) {
    ip = ip.slice(7);
  }

  const version = net.isIP(ip);
  if (version === 4) {
    const parts = ip.split(".").map((n) => Number(n));
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
      return true;
    }
    const [a, b] = parts;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8 (RFC1918)
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
    if (a === 127) return true; // 127.0.0.0/8 (Loopback)
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 (Link-local / AWS/GCP/Azure metadata)
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 (RFC1918)
    if (a === 192 && b === 168) return true; // 192.168.0.0/16 (RFC1918)
    if (a === 192 && b === 0 && parts[2] === 0) return true; // 192.0.0.0/24
    if (a >= 224) return true; // Multicast & reserved (224.0.0.0+)
    return false;
  }

  if (version === 6) {
    if (ip === "::" || ip === "::1") return true;
    if (ip.startsWith("fc") || ip.startsWith("fd")) return true; // Unique local fc00::/7
    if (ip.startsWith("fe8") || ip.startsWith("fe9") || ip.startsWith("fea") || ip.startsWith("feb")) {
      return true; // Link-local fe80::/10
    }
    if (ip.startsWith("ff")) return true; // Multicast
    return false;
  }

  return true;
}

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata.google.internal",
  "metadata",
  "instance-data",
]);

export async function validateWebhookTargetUrl(
  rawUrl: string
): Promise<{ ok: true; url: URL } | { ok: false; reason: string }> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { ok: false, reason: "Invalid webhook URL." };
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { ok: false, reason: "Webhook URL must use http:// or https://." };
  }

  if (parsed.username || parsed.password) {
    return { ok: false, reason: "Webhook URL must not contain credentials." };
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    !host ||
    BLOCKED_HOSTNAMES.has(host) ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    return {
      ok: false,
      reason: "Localhost and internal hostnames are blocked for webhook targets.",
    };
  }

  if (net.isIP(host)) {
    if (isPrivateOrReservedIp(host)) {
      return {
        ok: false,
        reason: "Private, loopback, and metadata IP ranges are blocked for webhook targets.",
      };
    }
    return { ok: true, url: parsed };
  }

  try {
    const records = await dns.lookup(host, { all: true, verbatim: true });
    if (records.length === 0) {
      return { ok: false, reason: "Webhook hostname could not be resolved." };
    }
    for (const rec of records) {
      if (isPrivateOrReservedIp(rec.address)) {
        return {
          ok: false,
          reason: "Webhook hostname resolves to a private or reserved IP address.",
        };
      }
    }
    return { ok: true, url: parsed };
  } catch {
    return { ok: false, reason: "Webhook hostname DNS resolution failed." };
  }
}

/**
 * Prevents Shadow DOM <style> tag breakout and dangerous CSS directives.
 */
export function sanitizeCustomCss(
  input: string | null | undefined
): string | null {
  if (!input) return null;
  const cleaned = input
    .replace(/<\/\s*style/gi, "")
    .replace(/<\s*script/gi, "")
    .replace(/@import\b[^;]*;?/gi, "")
    .replace(/expression\s*\(/gi, "")
    .replace(/javascript\s*:/gi, "")
    .replace(/behavior\s*:/gi, "")
    .replace(/url\s*\(\s*['"]?\s*data\s*:/gi, "url(")
    .trim();
  return cleaned.length > 0 ? cleaned.slice(0, 10_000) : null;
}
