import crypto from "node:crypto";
import os from "node:os";
import { count, eq, inArray } from "drizzle-orm";
import {
  buildFeatureStatusList,
  getCommunityLicenseState,
  normalizeDomain,
  verifyLicense,
  type LicenseState,
} from "@a-destek/licensing";
import { db } from "../db/index.js";
import {
  departments,
  projects,
  systemSettings,
  tickets,
  users,
  webhooks,
} from "../db/schema.js";

const LICENSE_SETTING_KEY = "license_key";
const INSTANCE_ID_SETTING_KEY = "instance_id";
const VERIFICATION_META_KEY = "license_verification_meta";

const OFFICIAL_AUTHORITY_URL = "https://admin.adestek.atlasyazilim.org";
const APP_VERSION = "0.1.0";
const REQUEST_TIMEOUT_MS = 8_000;
const GRACE_PERIOD_MS = 7 * 24 * 60 * 60 * 1000; // 7 days offline grace after online verification
const HEARTBEAT_INTERVAL_MS = 6 * 60 * 60 * 1000; // 6 hours

export type RemoteLicenseStatus =
  | "unlicensed"
  | "active"
  | "grace_period"
  | "revoked"
  | "suspended"
  | "deleted"
  | "activation_limit_exceeded"
  | "domain_mismatch"
  | "invalid"
  | "unreachable";

export interface LicenseVerificationMeta {
  authorityUrl: string;
  instanceId: string;
  domain: string;
  remoteStatus: RemoteLicenseStatus;
  lastVerifiedAt: string | null;
  leaseExpiresAt: string | null;
  activeInstances: number | null;
  maxActivations: number | null;
  message: string | null;
}

interface AuthorityResponse {
  valid?: boolean;
  status?: string;
  leaseExpiresAt?: string;
  activeInstances?: number;
  maxActivations?: number | null;
  message?: string;
}

let cachedState: LicenseState = getCommunityLicenseState();
let cachedInstanceId = "";
let cachedMeta: LicenseVerificationMeta = {
  authorityUrl: OFFICIAL_AUTHORITY_URL,
  instanceId: "",
  domain: "",
  remoteStatus: "unlicensed",
  lastVerifiedAt: null,
  leaseExpiresAt: null,
  activeInstances: null,
  maxActivations: null,
  message: null,
};
let heartbeatTimer: ReturnType<typeof setInterval> | null = null;

export function getLicenseAuthorityUrl(): string {
  // In production, always lock strictly to the official Atlas Software authority domain.
  if (process.env.NODE_ENV === "production") {
    return OFFICIAL_AUTHORITY_URL;
  }
  const custom = process.env.ADESTEK_LICENSE_SERVER_URL?.trim();
  if (custom && /^https?:\/\//i.test(custom)) {
    return custom.replace(/\/+$/, "");
  }
  return OFFICIAL_AUTHORITY_URL;
}

export function resolveInstallationDomain(hintHost?: string | null): string {
  const candidates = [
    process.env.APP_URL,
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.PUBLIC_URL,
    hintHost,
    process.env.NEXT_PUBLIC_API_URL,
    os.hostname(),
  ];
  for (const c of candidates) {
    const clean = normalizeDomain(c);
    if (clean) return clean;
  }
  return "localhost";
}

async function ensureInstanceId(): Promise<string> {
  if (cachedInstanceId) return cachedInstanceId;
  const [row] = await db
    .select()
    .from(systemSettings)
    .where(eq(systemSettings.key, INSTANCE_ID_SETTING_KEY))
    .limit(1);

  if (row?.value) {
    cachedInstanceId = row.value;
    return cachedInstanceId;
  }

  const generated = `inst_${crypto.randomUUID()}`;
  await db
    .insert(systemSettings)
    .values({
      key: INSTANCE_ID_SETTING_KEY,
      value: generated,
      updatedAt: new Date(),
    })
    .onConflictDoNothing();

  cachedInstanceId = generated;
  return cachedInstanceId;
}

async function loadStoredMeta(instanceId: string): Promise<LicenseVerificationMeta> {
  const authorityUrl = getLicenseAuthorityUrl();
  const [row] = await db
    .select()
    .from(systemSettings)
    .where(eq(systemSettings.key, VERIFICATION_META_KEY))
    .limit(1);

  if (row?.value) {
    try {
      const parsed = JSON.parse(row.value) as Partial<LicenseVerificationMeta>;
      return {
        authorityUrl,
        instanceId,
        domain: parsed.domain || resolveInstallationDomain(),
        remoteStatus: parsed.remoteStatus ?? "unlicensed",
        lastVerifiedAt: parsed.lastVerifiedAt ?? null,
        leaseExpiresAt: parsed.leaseExpiresAt ?? null,
        activeInstances: parsed.activeInstances ?? null,
        maxActivations: parsed.maxActivations ?? null,
        message: parsed.message ?? null,
      };
    } catch {
      // fall through
    }
  }

  return {
    authorityUrl,
    instanceId,
    domain: resolveInstallationDomain(),
    remoteStatus: "unlicensed",
    lastVerifiedAt: null,
    leaseExpiresAt: null,
    activeInstances: null,
    maxActivations: null,
    message: null,
  };
}

async function saveMeta(meta: LicenseVerificationMeta): Promise<void> {
  cachedMeta = meta;
  await db
    .insert(systemSettings)
    .values({
      key: VERIFICATION_META_KEY,
      value: JSON.stringify(meta),
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: systemSettings.key,
      set: {
        value: JSON.stringify(meta),
        updatedAt: new Date(),
      },
    });
}

async function getStoredLicenseKey(): Promise<string | null> {
  const [row] = await db
    .select()
    .from(systemSettings)
    .where(eq(systemSettings.key, LICENSE_SETTING_KEY))
    .limit(1);
  return row?.value || process.env.ADESTEK_LICENSE_KEY || null;
}

async function collectUsageSnapshot() {
  const [[proj], [agt], [dept], [wh], [actTkt]] = await Promise.all([
    db.select({ total: count() }).from(projects),
    db.select({ total: count() }).from(users),
    db.select({ total: count() }).from(departments),
    db.select({ total: count() }).from(webhooks),
    db
      .select({ total: count() })
      .from(tickets)
      .where(
        inArray(tickets.status, ["open", "in_progress", "waiting_customer"])
      ),
  ]);
  return {
    projects: proj?.total ?? 0,
    agents: agt?.total ?? 0,
    departments: dept?.total ?? 0,
    webhooks: wh?.total ?? 0,
    activeTickets: actTkt?.total ?? 0,
  };
}

async function callLicenseAuthority(
  endpoint: "/api/v1/licenses/activate" | "/api/v1/licenses/heartbeat" | "/api/v1/licenses/deactivate",
  payload: Record<string, unknown>
): Promise<
  | { reachable: true; httpStatus: number; data: AuthorityResponse }
  | { reachable: false; error: string }
> {
  const url = `${getLicenseAuthorityUrl()}${endpoint}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": `A-Destek/${APP_VERSION}`,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const data = (await res.json().catch(() => ({}))) as AuthorityResponse;
    return { reachable: true, httpStatus: res.status, data };
  } catch (err) {
    return {
      reachable: false,
      error: err instanceof Error ? err.message : "Network error",
    };
  } finally {
    clearTimeout(timer);
  }
}

function mapRejectionStatus(raw?: string): RemoteLicenseStatus {
  switch (raw) {
    case "revoked":
    case "suspended":
    case "deleted":
    case "activation_limit_exceeded":
    case "domain_mismatch":
      return raw;
    default:
      return "invalid";
  }
}

export async function syncLicenseWithAuthority(
  domainHint?: string | null
): Promise<{ state: LicenseState; meta: LicenseVerificationMeta }> {
  const instanceId = await ensureInstanceId();
  const prevMeta = await loadStoredMeta(instanceId);
  const effectiveKey = await getStoredLicenseKey();
  const authorityUrl = getLicenseAuthorityUrl();
  const domain = resolveInstallationDomain(domainHint || prevMeta.domain);

  if (!effectiveKey) {
    cachedState = getCommunityLicenseState();
    const meta: LicenseVerificationMeta = {
      authorityUrl,
      instanceId,
      domain,
      remoteStatus: "unlicensed",
      lastVerifiedAt: null,
      leaseExpiresAt: null,
      activeInstances: null,
      maxActivations: null,
      message: null,
    };
    await saveMeta(meta);
    return { state: cachedState, meta };
  }

  // Step 1: Local Ed25519 cryptographic signature & domain validation
  const localCheck = verifyLicense(effectiveKey, undefined, domain);
  if (!localCheck.valid) {
    cachedState = getCommunityLicenseState();
    const meta: LicenseVerificationMeta = {
      ...prevMeta,
      authorityUrl,
      instanceId,
      domain,
      remoteStatus:
        localCheck.reason === "DOMAIN_MISMATCH" ? "domain_mismatch" : "invalid",
      message: localCheck.reason ?? "INVALID_LICENSE",
    };
    await saveMeta(meta);
    return { state: cachedState, meta };
  }

  // Step 2: Online heartbeat verification with admin.adestek.atlasyazilim.org
  const usage = await collectUsageSnapshot();
  const remote = await callLicenseAuthority("/api/v1/licenses/heartbeat", {
    licenseKey: effectiveKey.trim(),
    instanceId,
    domain,
    appVersion: APP_VERSION,
    hostname: os.hostname(),
    usage,
  });

  if (remote.reachable) {
    if (remote.httpStatus >= 200 && remote.httpStatus < 300 && remote.data.valid) {
      const nowIso = new Date().toISOString();
      const leaseExpiresAt =
        remote.data.leaseExpiresAt ??
        new Date(Date.now() + GRACE_PERIOD_MS).toISOString();
      cachedState = localCheck.state;
      const meta: LicenseVerificationMeta = {
        authorityUrl,
        instanceId,
        domain,
        remoteStatus: "active",
        lastVerifiedAt: nowIso,
        leaseExpiresAt,
        activeInstances: remote.data.activeInstances ?? prevMeta.activeInstances,
        maxActivations:
          remote.data.maxActivations !== undefined
            ? remote.data.maxActivations
            : localCheck.state.maxActivations,
        message: remote.data.message ?? null,
      };
      await saveMeta(meta);
      return { state: cachedState, meta };
    }

    // Explicit rejection from authority (revoked, suspended, deleted, limit exceeded, domain mismatch)
    if (remote.httpStatus >= 400 && remote.httpStatus < 500) {
      cachedState = getCommunityLicenseState();
      const rejectedStatus = mapRejectionStatus(remote.data.status);
      const meta: LicenseVerificationMeta = {
        ...prevMeta,
        authorityUrl,
        instanceId,
        domain,
        remoteStatus: rejectedStatus,
        lastVerifiedAt: new Date().toISOString(),
        leaseExpiresAt: null,
        message:
          remote.data.message ??
          `License rejected by authority (${rejectedStatus}).`,
      };
      await saveMeta(meta);
      return { state: cachedState, meta };
    }
  }

  // Step 3: Authority temporarily unreachable -> honor valid offline lease grace window if previously verified
  const leaseMs = prevMeta.leaseExpiresAt
    ? Date.parse(prevMeta.leaseExpiresAt)
    : Number.NaN;
  if (!Number.isNaN(leaseMs) && leaseMs > Date.now()) {
    cachedState = localCheck.state;
    const meta: LicenseVerificationMeta = {
      ...prevMeta,
      authorityUrl,
      instanceId,
      domain,
      remoteStatus: "grace_period",
      message:
        "License server temporarily unreachable; operating within verified grace window.",
    };
    await saveMeta(meta);
    return { state: cachedState, meta };
  }

  // Grace period expired or never verified online -> fall back safely to Community
  cachedState = getCommunityLicenseState();
  const meta: LicenseVerificationMeta = {
    ...prevMeta,
    authorityUrl,
    instanceId,
    domain,
    remoteStatus: "unreachable",
    message:
      "Unable to verify license with admin.adestek.atlasyazilim.org. Check connectivity and retry.",
  };
  await saveMeta(meta);
  return { state: cachedState, meta };
}

export async function refreshLicenseState(): Promise<LicenseState> {
  const { state } = await syncLicenseWithAuthority();
  return state;
}

export function startLicenseHeartbeat(): void {
  if (heartbeatTimer) return;
  heartbeatTimer = setInterval(() => {
    void syncLicenseWithAuthority().catch(() => {});
  }, HEARTBEAT_INTERVAL_MS);
  heartbeatTimer.unref?.();
}

export function getActiveLicenseState(): LicenseState {
  return cachedState;
}

export function getLicenseVerificationMeta(): LicenseVerificationMeta {
  return cachedMeta;
}

export async function activateLicenseKey(
  licenseKey: string,
  domainHint?: string | null
) {
  const instanceId = await ensureInstanceId();
  const authorityUrl = getLicenseAuthorityUrl();
  const domain = resolveInstallationDomain(domainHint);
  const trimmedKey = licenseKey.trim();

  // 1. Local Ed25519 signature + domain verification
  const localCheck = verifyLicense(trimmedKey, undefined, domain);
  if (!localCheck.valid) {
    return {
      ok: false as const,
      httpStatus: 400,
      reason: localCheck.reason ?? "INVALID_LICENSE",
      message:
        localCheck.reason === "DOMAIN_MISMATCH"
          ? `This license key is restricted to specific domain(s) and cannot be activated on "${domain}".`
          : "The provided license key signature is invalid or corrupted.",
    };
  }

  // 2. Mandatory online activation against https://admin.adestek.atlasyazilim.org
  const remote = await callLicenseAuthority("/api/v1/licenses/activate", {
    licenseKey: trimmedKey,
    instanceId,
    domain,
    appVersion: APP_VERSION,
    hostname: os.hostname(),
  });

  if (!remote.reachable) {
    return {
      ok: false as const,
      httpStatus: 503,
      reason: "LICENSE_SERVER_UNREACHABLE",
      message: `Could not connect to license server (${authorityUrl}) to activate this key.`,
    };
  }

  if (remote.httpStatus < 200 || remote.httpStatus >= 300 || !remote.data.valid) {
    const status = mapRejectionStatus(remote.data.status);
    return {
      ok: false as const,
      httpStatus: remote.httpStatus >= 400 && remote.httpStatus < 500 ? remote.httpStatus : 403,
      reason: status.toUpperCase(),
      message:
        remote.data.message ??
        `License activation rejected by authority (${status}).`,
    };
  }

  await db
    .insert(systemSettings)
    .values({
      key: LICENSE_SETTING_KEY,
      value: trimmedKey,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: systemSettings.key,
      set: {
        value: trimmedKey,
        updatedAt: new Date(),
      },
    });

  const nowIso = new Date().toISOString();
  const leaseExpiresAt =
    remote.data.leaseExpiresAt ??
    new Date(Date.now() + GRACE_PERIOD_MS).toISOString();

  cachedState = localCheck.state;
  const meta: LicenseVerificationMeta = {
    authorityUrl,
    instanceId,
    domain,
    remoteStatus: "active",
    lastVerifiedAt: nowIso,
    leaseExpiresAt,
    activeInstances: remote.data.activeInstances ?? 1,
    maxActivations:
      remote.data.maxActivations !== undefined
        ? remote.data.maxActivations
        : localCheck.state.maxActivations,
    message: remote.data.message ?? null,
  };
  await saveMeta(meta);

  return {
    ok: true as const,
    state: cachedState,
    features: buildFeatureStatusList(cachedState),
    verification: meta,
  };
}

export async function deactivateLicenseKey(
  domainHint?: string | null
): Promise<{ state: LicenseState; verification: LicenseVerificationMeta }> {
  const instanceId = await ensureInstanceId();
  const existingKey = await getStoredLicenseKey();
  const domain = resolveInstallationDomain(domainHint);

  if (existingKey) {
    // Best-effort release of activation slot on admin.adestek.atlasyazilim.org
    await callLicenseAuthority("/api/v1/licenses/deactivate", {
      licenseKey: existingKey.trim(),
      instanceId,
      domain,
    });
  }

  await db
    .delete(systemSettings)
    .where(eq(systemSettings.key, LICENSE_SETTING_KEY));

  cachedState = getCommunityLicenseState();
  const meta: LicenseVerificationMeta = {
    authorityUrl: getLicenseAuthorityUrl(),
    instanceId,
    domain,
    remoteStatus: "unlicensed",
    lastVerifiedAt: null,
    leaseExpiresAt: null,
    activeInstances: null,
    maxActivations: null,
    message: null,
  };
  await saveMeta(meta);

  return { state: cachedState, verification: meta };
}
