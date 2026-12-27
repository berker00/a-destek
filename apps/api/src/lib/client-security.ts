import type { FastifyRequest } from "fastify";
import { desc, eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { bannedIps } from "../db/schema.js";

export interface ParsedClientTelemetry {
  ipAddress: string;
  userAgent: string;
  browser: string;
  os: string;
  acceptLanguage: string | null;
  referrer: string | null;
  pageUrl: string | null;
  timezone: string | null;
  screen: string | null;
}

export function extractClientIp(request: FastifyRequest): string {
  const trustProxy = process.env.TRUST_PROXY === "true";
  let raw = "";
  if (trustProxy) {
    const xff = request.headers["x-forwarded-for"];
    if (typeof xff === "string" && xff.trim()) {
      raw = xff.split(",")[0].trim();
    } else if (typeof request.headers["x-real-ip"] === "string") {
      raw = request.headers["x-real-ip"].trim();
    }
  }
  if (!raw) {
    raw = request.socket?.remoteAddress || request.ip || "127.0.0.1";
  }

  // Normalize IPv4-mapped IPv6 addresses (e.g. ::ffff:127.0.0.1 -> 127.0.0.1)
  if (raw.startsWith("::ffff:")) {
    raw = raw.slice(7);
  }
  if (raw === "::1") {
    raw = "127.0.0.1";
  }
  return raw.slice(0, 64);
}

export function parseUserAgentSummary(ua: string): {
  browser: string;
  os: string;
} {
  let browser = "Unknown Browser";
  if (/Edg\//i.test(ua)) browser = "Edge";
  else if (/OPR\//i.test(ua) || /Opera/i.test(ua)) browser = "Opera";
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = "Chrome";
  else if (/Firefox\//i.test(ua)) browser = "Firefox";
  else if (/Safari\//i.test(ua) && !/Chrome/i.test(ua)) browser = "Safari";
  else if (/curl\//i.test(ua)) browser = "cURL";

  let os = "Unknown OS";
  if (/iPhone|iPad|iPod/i.test(ua)) os = "iOS";
  else if (/Android/i.test(ua)) os = "Android";
  else if (/Mac OS X|Macintosh/i.test(ua)) os = "macOS";
  else if (/Windows/i.test(ua)) os = "Windows";
  else if (/Linux/i.test(ua)) os = "Linux";

  return { browser, os };
}

export function collectClientTelemetry(
  request: FastifyRequest,
  extra?: {
    pageUrl?: string;
    timezone?: string;
    screen?: string;
  }
): ParsedClientTelemetry {
  const ipAddress = extractClientIp(request);
  const userAgent =
    typeof request.headers["user-agent"] === "string"
      ? request.headers["user-agent"].slice(0, 400)
      : "";
  const { browser, os } = parseUserAgentSummary(userAgent);
  const acceptLanguage =
    typeof request.headers["accept-language"] === "string"
      ? request.headers["accept-language"].split(",")[0]?.trim().slice(0, 32) ||
        null
      : null;
  const referrer =
    typeof request.headers.referer === "string"
      ? request.headers.referer.slice(0, 500)
      : null;

  return {
    ipAddress,
    userAgent,
    browser,
    os,
    acceptLanguage,
    referrer,
    pageUrl: extra?.pageUrl?.slice(0, 500) || referrer || null,
    timezone: extra?.timezone?.slice(0, 64) || null,
    screen: extra?.screen?.slice(0, 32) || null,
  };
}

let bannedSet = new Set<string>();

export async function refreshBannedIpsCache(): Promise<void> {
  const rows = await db
    .select({ ipAddress: bannedIps.ipAddress })
    .from(bannedIps);
  bannedSet = new Set(rows.map((r) => r.ipAddress));
}

export function isIpBanned(ipAddress: string): boolean {
  return bannedSet.has(ipAddress);
}

export async function listBannedIps() {
  return db.select().from(bannedIps).orderBy(desc(bannedIps.createdAt));
}

export async function banIpAddress(
  ipAddress: string,
  reason: string | null,
  bannedById: string
) {
  const cleanIp = ipAddress.trim().slice(0, 64);
  const [record] = await db
    .insert(bannedIps)
    .values({
      ipAddress: cleanIp,
      reason: reason?.trim() || null,
      bannedById,
    })
    .onConflictDoUpdate({
      target: bannedIps.ipAddress,
      set: {
        reason: reason?.trim() || null,
        bannedById,
        createdAt: new Date(),
      },
    })
    .returning();
  bannedSet.add(cleanIp);
  return record;
}

export async function unbanIpAddress(ipAddress: string): Promise<boolean> {
  const cleanIp = ipAddress.trim();
  const deleted = await db
    .delete(bannedIps)
    .where(eq(bannedIps.ipAddress, cleanIp))
    .returning({ id: bannedIps.id });
  bannedSet.delete(cleanIp);
  return deleted.length > 0;
}
