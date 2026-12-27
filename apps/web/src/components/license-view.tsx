"use client";

import { useState } from "react";
import {
  Check,
  Globe,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Unlock,
} from "lucide-react";
import { apiFetch, type LicenseResponseDto } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { TierBadge } from "./badges";

interface LicenseViewProps {
  data: LicenseResponseDto | null;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function LicenseView({ data, onRefresh, onNotify }: LicenseViewProps) {
  const { locale, t } = useI18n();
  const dateLocale = locale === "tr" ? "tr-TR" : "en-US";
  const [licenseKey, setLicenseKey] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const license = data?.license;
  const verification = data?.verification;
  const features = data?.features ?? [];
  const usage = data?.usage ?? {
    projects: 0,
    agents: 0,
    webhooks: 0,
    departments: 0,
  };

  async function handleActivate(e: React.FormEvent) {
    e.preventDefault();
    if (!licenseKey.trim()) return;
    setSubmitting(true);
    try {
      await apiFetch("/v1/license/activate", {
        method: "POST",
        body: JSON.stringify({ licenseKey: licenseKey.trim() }),
      });
      setLicenseKey("");
      await onRefresh();
      onNotify(t.license.toastActivated);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : "License activation failed."
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeactivate() {
    try {
      await apiFetch("/v1/license", { method: "DELETE" });
      await onRefresh();
      onNotify(t.license.toastDeactivated);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to remove license.");
    }
  }

  async function handleSync() {
    setSyncing(true);
    try {
      await apiFetch("/v1/license/sync", { method: "POST" });
      await onRefresh();
      onNotify(t.license.toastSynced);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "License sync failed.");
    } finally {
      setSyncing(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="border border-zinc-200 bg-white p-6 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-100 pb-4">
            <div>
              <div className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                {t.license.activeEdition}
              </div>
              <div className="mt-2 flex items-center gap-2.5">
                <TierBadge tier={license?.tier ?? "community"} />
                {license?.isLifetime && (
                  <span className="inline-flex items-center gap-1 rounded border border-zinc-300 bg-zinc-50 px-2 py-0.5 font-mono text-[11px] font-medium text-zinc-800">
                    <ShieldCheck className="h-3 w-3" strokeWidth={1.75} />
                    {t.license.perpetual}
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={syncing}
                onClick={() => void handleSync()}
                className="inline-flex items-center gap-1.5 rounded border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:border-zinc-950 hover:text-zinc-950 disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`}
                  strokeWidth={1.75}
                />
                {syncing ? t.license.syncing : t.license.syncNow}
              </button>
              {license?.isLicensed && (
                <button
                  type="button"
                  onClick={() => void handleDeactivate()}
                  className="inline-flex items-center gap-1.5 rounded border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:border-zinc-950 hover:text-zinc-950"
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                  {t.license.removeKey}
                </button>
              )}
            </div>
          </div>

          <dl className="mt-4 grid grid-cols-2 gap-4 text-xs">
            <div>
              <dt className="text-zinc-500">{t.license.licensee}</dt>
              <dd className="mt-1 font-medium text-zinc-950">
                {license?.licensee ?? t.license.communityUser}
              </dd>
            </div>
            <div>
              <dt className="text-zinc-500">{t.license.licenseId}</dt>
              <dd className="mt-1 font-mono text-zinc-950">
                {license?.licenseId ?? "COMMUNITY-MIT"}
              </dd>
            </div>
            <div>
              <dt className="text-zinc-500">{t.license.verificationMethod}</dt>
              <dd className="mt-1 font-mono text-zinc-950">
                {t.license.ed25519Offline}
              </dd>
            </div>
            <div>
              <dt className="text-zinc-500">{t.license.expiration}</dt>
              <dd className="mt-1 font-mono text-zinc-950">
                {license?.isLifetime
                  ? t.license.neverLifetime
                  : (license?.expiresAt ?? t.license.openSourceCore)}
              </dd>
            </div>
            <div>
              <dt className="text-zinc-500">{t.license.onlineStatusLabel}</dt>
              <dd className="mt-1 flex items-center gap-1.5 font-mono text-zinc-950">
                <Globe className="h-3.5 w-3.5 text-zinc-500" strokeWidth={1.75} />
                <span>
                  {t.license.remoteStatusMap[
                    verification?.remoteStatus ?? "unlicensed"
                  ] ?? verification?.remoteStatus}
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-zinc-500">{t.license.lastVerifiedLabel}</dt>
              <dd className="mt-1 font-mono text-zinc-950">
                {verification?.lastVerifiedAt
                  ? new Date(verification.lastVerifiedAt).toLocaleString(
                      dateLocale
                    )
                  : "—"}
              </dd>
            </div>
            <div className="col-span-2">
              <dt className="text-zinc-500">{t.license.instanceIdLabel}</dt>
              <dd className="mt-1 break-all font-mono text-[11px] text-zinc-700">
                {verification?.instanceId || "—"}
                {verification?.domain ? ` · ${verification.domain}` : ""}
              </dd>
            </div>
          </dl>

          {verification?.message &&
            verification.remoteStatus !== "active" &&
            verification.remoteStatus !== "unlicensed" && (
              <div className="mt-4 rounded border border-dashed border-zinc-400 bg-zinc-50 px-3 py-2 text-xs text-zinc-800">
                {verification.message}
              </div>
            )}

          <div className="mt-6 grid grid-cols-2 gap-3 border-t border-zinc-100 pt-5 sm:grid-cols-4">
            {[
              {
                label: t.license.quotaProjects,
                used: usage.projects,
                limit: license ? license.limits.maxProjects : 1,
              },
              {
                label: t.license.quotaAgents,
                used: usage.agents,
                limit: license ? license.limits.maxAgents : 3,
              },
              {
                label: t.license.quotaDepartments,
                used: usage.departments,
                limit: license ? license.limits.maxDepartments : 1,
              },
              {
                label: t.license.quotaWebhooks,
                used: usage.webhooks,
                limit: license ? license.limits.maxWebhooks : 1,
              },
            ].map((quota) => (
              <div
                key={quota.label}
                className="rounded border border-zinc-200 bg-zinc-50 p-3"
              >
                <div className="text-[11px] uppercase tracking-wider text-zinc-500">
                  {quota.label}
                </div>
                <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-zinc-950">
                  {quota.used}
                  <span className="text-xs font-normal text-zinc-400">
                    {" "}
                    / {quota.limit === null ? t.common.unlimited : quota.limit}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <form
          onSubmit={handleActivate}
          className="flex flex-col justify-between border border-zinc-950 bg-zinc-950 p-6 text-white lg:col-span-5"
        >
          <div>
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-zinc-400">
              <KeyRound className="h-4 w-4 text-white" strokeWidth={1.75} />
              {t.license.activationEyebrow}
            </div>
            <h3 className="mt-2 text-base font-semibold tracking-tight">
              {t.license.activationTitle}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-zinc-400">
              {t.license.activationDesc}
            </p>

            <textarea
              rows={4}
              required
              value={licenseKey}
              onChange={(e) => setLicenseKey(e.target.value)}
              placeholder="ADESTEK.eyJpZCI6IkxJQy0..."
              className="mt-4 w-full resize-none rounded border border-zinc-700 bg-zinc-900 p-3 font-mono text-xs text-white placeholder:text-zinc-600 focus:border-white focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || !licenseKey.trim()}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded bg-white px-4 py-2.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-zinc-200 disabled:opacity-50"
          >
            <Unlock className="h-3.5 w-3.5" strokeWidth={1.75} />
            {submitting ? t.license.verifying : t.license.activateButton}
          </button>
        </form>
      </div>

      <div className="border border-zinc-200 bg-white">
        <div className="border-b border-zinc-200 px-6 py-4">
          <h3 className="text-sm font-semibold text-zinc-950">
            {t.license.matrixTitle}
          </h3>
          <p className="text-xs text-zinc-500">{t.license.matrixDesc}</p>
        </div>

        <div className="grid grid-cols-1 divide-y divide-zinc-100 md:grid-cols-2 md:divide-y-0">
          {features.map((feat, idx) => {
            const localized = t.license.features[feat.key];
            return (
              <div
                key={feat.key}
                className={`flex items-start justify-between gap-4 border-zinc-100 p-5 ${
                  idx >= 2 ? "md:border-t" : ""
                } ${idx % 2 === 1 ? "md:border-l" : ""}`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded border ${
                      feat.enabled
                        ? "border-zinc-950 bg-zinc-950 text-white"
                        : "border-zinc-200 bg-zinc-50 text-zinc-400"
                    }`}
                  >
                    {feat.enabled ? (
                      <Check className="h-3.5 w-3.5" strokeWidth={2} />
                    ) : (
                      <Lock className="h-3.5 w-3.5" strokeWidth={1.75} />
                    )}
                  </div>
                  <div>
                    <div className="text-sm font-medium text-zinc-950">
                      {localized?.label ?? feat.label}
                    </div>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      {localized?.description ?? feat.description}
                    </p>
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider ${
                    feat.enabled
                      ? "border-zinc-950 bg-zinc-950 text-white"
                      : "border-zinc-200 bg-zinc-50 text-zinc-500"
                  }`}
                >
                  {feat.enabled
                    ? t.common.unlocked
                    : feat.minimumTier === "agency_lifetime"
                      ? "Agency"
                      : "Pro"}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
