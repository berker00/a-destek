import crypto from "node:crypto";
import { z } from "zod";
import {
  FEATURE_CATALOG,
  FEATURE_KEYS,
  LICENSE_TIERS,
  TIER_FEATURES,
  TIER_LIMITS,
  type FeatureKey,
  type LicenseTier,
  type TierLimits,
} from "@a-destek/shared";
import { DEFAULT_LICENSE_PUBLIC_KEY_PEM } from "./public-key.js";

const LICENSE_PREFIX = "ADESTEK";

const licensePayloadSchema = z.object({
  id: z.string().min(4).max(64),
  tier: z.enum(LICENSE_TIERS),
  licensee: z.string().min(1).max(160),
  email: z.string().email(),
  issuedAt: z.string().datetime(),
  expiresAt: z.string().datetime().nullable(),
  allowedDomains: z.array(z.string().min(1).max(255)).optional(),
  maxActivations: z.number().int().positive().nullable().optional(),
  features: z.array(z.enum(FEATURE_KEYS)).optional(),
  limits: z
    .object({
      maxProjects: z.number().int().positive().nullable().optional(),
      maxAgents: z.number().int().positive().nullable().optional(),
      maxWebhooks: z.number().int().positive().nullable().optional(),
      maxDepartments: z.number().int().positive().nullable().optional(),
    })
    .optional(),
});

export type LicensePayload = z.infer<typeof licensePayloadSchema>;

export interface LicenseState {
  tier: LicenseTier;
  isLicensed: boolean;
  isLifetime: boolean;
  licenseId: string | null;
  licensee: string | null;
  email: string | null;
  issuedAt: string | null;
  expiresAt: string | null;
  allowedDomains: string[];
  maxActivations: number | null;
  features: FeatureKey[];
  limits: TierLimits;
}

export interface LicenseVerificationResult {
  valid: boolean;
  reason?: string;
  state: LicenseState;
}

export interface GeneratedKeyPair {
  publicKeyPem: string;
  privateKeyPem: string;
}

export function generateLicenseKeyPair(): GeneratedKeyPair {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519");
  return {
    publicKeyPem: publicKey.export({ type: "spki", format: "pem" }).toString(),
    privateKeyPem: privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
  };
}

export function getCommunityLicenseState(): LicenseState {
  return {
    tier: "community",
    isLicensed: false,
    isLifetime: false,
    licenseId: null,
    licensee: null,
    email: null,
    issuedAt: null,
    expiresAt: null,
    allowedDomains: [],
    maxActivations: null,
    features: [...TIER_FEATURES.community],
    limits: { ...TIER_LIMITS.community },
  };
}

export function normalizeDomain(input: string | null | undefined): string {
  if (!input) return "";
  let clean = input.trim().toLowerCase();
  clean = clean.replace(/^https?:\/\//, "");
  clean = clean.split("/")[0] ?? "";
  clean = clean.split(":")[0] ?? "";
  return clean.replace(/\.+$/, "");
}

export function isDomainAllowed(
  allowedDomains: readonly string[] | undefined,
  currentDomain?: string | null
): boolean {
  if (!allowedDomains || allowedDomains.length === 0) return true;
  const host = normalizeDomain(currentDomain);
  if (!host) return false;
  for (const rawRule of allowedDomains) {
    const rule = normalizeDomain(rawRule);
    if (!rule) continue;
    if (rule === "*") return true;
    if (rule.startsWith("*.")) {
      const base = rule.slice(2);
      if (host === base || host.endsWith(`.${base}`)) return true;
    } else if (host === rule) {
      return true;
    }
  }
  return false;
}

export function signLicense(
  payload: LicensePayload,
  privateKeyPem: string
): string {
  const validated = licensePayloadSchema.parse(payload);
  const payloadBytes = Buffer.from(JSON.stringify(validated), "utf8");
  const payloadB64 = payloadBytes.toString("base64url");
  const privateKey = crypto.createPrivateKey(privateKeyPem);
  const signature = crypto.sign(null, Buffer.from(payloadB64, "utf8"), privateKey);
  const sigB64 = signature.toString("base64url");
  return `${LICENSE_PREFIX}.${payloadB64}.${sigB64}`;
}

function normalizePublicKey(rawKey?: string): string {
  // Security hardening: never trust process.env overrides at runtime.
  // Only the compiled-in official Atlas Software public key (or explicit test argument) is accepted.
  const candidate = rawKey?.trim();
  if (!candidate) {
    return DEFAULT_LICENSE_PUBLIC_KEY_PEM;
  }
  if (candidate.includes("BEGIN PUBLIC KEY")) {
    return candidate.replace(/\\n/g, "\n");
  }
  try {
    const decoded = Buffer.from(candidate, "base64").toString("utf8");
    if (decoded.includes("BEGIN PUBLIC KEY")) {
      return decoded;
    }
  } catch {
    // fall through
  }
  return DEFAULT_LICENSE_PUBLIC_KEY_PEM;
}

export function verifyLicense(
  licenseKey: string | null | undefined,
  publicKeyPemOverride?: string,
  currentDomain?: string | null
): LicenseVerificationResult {
  const fallback = getCommunityLicenseState();
  if (!licenseKey || !licenseKey.trim()) {
    return { valid: false, reason: "NO_LICENSE_KEY", state: fallback };
  }

  const parts = licenseKey.trim().split(".");
  if (parts.length !== 3 || parts[0] !== LICENSE_PREFIX) {
    return { valid: false, reason: "INVALID_FORMAT", state: fallback };
  }

  const [, payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) {
    return { valid: false, reason: "INVALID_FORMAT", state: fallback };
  }

  try {
    const pubKeyPem = normalizePublicKey(publicKeyPemOverride);
    const publicKey = crypto.createPublicKey(pubKeyPem);
    const sigBytes = Buffer.from(sigB64, "base64url");
    const isAuthentic = crypto.verify(
      null,
      Buffer.from(payloadB64, "utf8"),
      publicKey,
      sigBytes
    );

    if (!isAuthentic) {
      return { valid: false, reason: "INVALID_SIGNATURE", state: fallback };
    }

    const decodedJson = Buffer.from(payloadB64, "base64url").toString("utf8");
    const parsed = licensePayloadSchema.safeParse(JSON.parse(decodedJson));
    if (!parsed.success) {
      return { valid: false, reason: "INVALID_PAYLOAD", state: fallback };
    }

    const payload = parsed.data;
    if (payload.expiresAt !== null) {
      const expiresMs = Date.parse(payload.expiresAt);
      if (Number.isNaN(expiresMs) || expiresMs <= Date.now()) {
        return { valid: false, reason: "LICENSE_EXPIRED", state: fallback };
      }
    }

    if (
      payload.allowedDomains &&
      payload.allowedDomains.length > 0 &&
      currentDomain !== undefined &&
      !isDomainAllowed(payload.allowedDomains, currentDomain)
    ) {
      return { valid: false, reason: "DOMAIN_MISMATCH", state: fallback };
    }

    const baseFeatures = new Set<FeatureKey>(TIER_FEATURES[payload.tier]);
    if (payload.features) {
      for (const f of payload.features) {
        baseFeatures.add(f);
      }
    }

    const baseLimits = TIER_LIMITS[payload.tier];
    const resolvedLimits: TierLimits = {
      maxProjects:
        payload.limits?.maxProjects !== undefined
          ? payload.limits.maxProjects
          : baseLimits.maxProjects,
      maxAgents:
        payload.limits?.maxAgents !== undefined
          ? payload.limits.maxAgents
          : baseLimits.maxAgents,
      maxWebhooks:
        payload.limits?.maxWebhooks !== undefined
          ? payload.limits.maxWebhooks
          : baseLimits.maxWebhooks,
      maxDepartments:
        payload.limits?.maxDepartments !== undefined
          ? payload.limits.maxDepartments
          : baseLimits.maxDepartments,
    };

    return {
      valid: true,
      state: {
        tier: payload.tier,
        isLicensed: payload.tier !== "community",
        isLifetime: payload.expiresAt === null && payload.tier !== "community",
        licenseId: payload.id,
        licensee: payload.licensee,
        email: payload.email,
        issuedAt: payload.issuedAt,
        expiresAt: payload.expiresAt,
        allowedDomains: payload.allowedDomains ?? [],
        maxActivations: payload.maxActivations ?? null,
        features: Array.from(baseFeatures),
        limits: resolvedLimits,
      },
    };
  } catch {
    return { valid: false, reason: "VERIFICATION_ERROR", state: fallback };
  }
}

export function hasFeature(state: LicenseState, feature: FeatureKey): boolean {
  return state.features.includes(feature);
}

export function checkResourceLimit(
  state: LicenseState,
  resource: keyof TierLimits,
  currentCount: number
): { allowed: boolean; limit: number | null; current: number } {
  const limit = state.limits[resource];
  if (limit === null) {
    return { allowed: true, limit: null, current: currentCount };
  }
  return {
    allowed: currentCount < limit,
    limit,
    current: currentCount,
  };
}

export function buildFeatureStatusList(state: LicenseState) {
  return FEATURE_CATALOG.map((item) => ({
    ...item,
    enabled: hasFeature(state, item.key),
  }));
}

export { DEFAULT_LICENSE_PUBLIC_KEY_PEM } from "./public-key.js";
