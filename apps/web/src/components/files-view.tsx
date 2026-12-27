"use client";

import { useEffect, useState } from "react";
import { Ban, Check, Paperclip, Save, ShieldCheck } from "lucide-react";
import {
  apiFetch,
  type BannedIpDto,
  type FileSharingConfigDto,
} from "@/lib/api";
import { useI18n } from "@/lib/i18n";

interface FilesViewProps {
  config: FileSharingConfigDto | null;
  safeCatalog: string[];
  bannedIps: BannedIpDto[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function FilesView({
  config,
  safeCatalog,
  bannedIps,
  onRefresh,
  onNotify,
}: FilesViewProps) {
  const { locale, t } = useI18n();
  const dateLocale = locale === "tr" ? "tr-TR" : "en-US";
  const [draft, setDraft] = useState<FileSharingConfigDto>({
    enabled: true,
    allowCustomerUploads: true,
    allowAgentUploads: true,
    maxFileSizeMb: 5,
    allowedExtensions: ["png", "jpg", "jpeg", "webp", "pdf", "txt", "zip"],
  });
  const [saving, setSaving] = useState(false);
  const [ipInput, setIpInput] = useState("");
  const [banReason, setBanReason] = useState("");
  const [banningIp, setBanningIp] = useState(false);

  useEffect(() => {
    if (config) {
      setDraft(config);
    }
  }, [config]);

  function toggleExtension(ext: string) {
    setDraft((prev) => {
      const exists = prev.allowedExtensions.includes(ext);
      if (exists && prev.allowedExtensions.length <= 1) return prev;
      return {
        ...prev,
        allowedExtensions: exists
          ? prev.allowedExtensions.filter((e) => e !== ext)
          : [...prev.allowedExtensions, ext],
      };
    });
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/v1/settings/file-sharing", {
        method: "PUT",
        body: JSON.stringify(draft),
      });
      await onRefresh();
      onNotify(t.files.toastSaved);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  }

  async function handleBanIp(e: React.FormEvent) {
    e.preventDefault();
    if (!ipInput.trim()) return;
    setBanningIp(true);
    try {
      await apiFetch("/v1/security/banned-ips", {
        method: "POST",
        body: JSON.stringify({
          ipAddress: ipInput.trim(),
          reason: banReason.trim() || null,
        }),
      });
      setIpInput("");
      setBanReason("");
      await onRefresh();
      onNotify(t.files.toastIpBanned);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to ban IP.");
    } finally {
      setBanningIp(false);
    }
  }

  async function handleUnbanIp(ip: string) {
    try {
      await apiFetch(`/v1/security/banned-ips/${encodeURIComponent(ip)}`, {
        method: "DELETE",
      });
      await onRefresh();
      onNotify(t.files.toastIpUnbanned);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to unban IP.");
    }
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSave}
        className="space-y-5 border border-zinc-200 bg-white p-6"
      >
        {/* Master & Role Switches */}
        <div className="space-y-3">
          {[
            {
              key: "enabled" as const,
              title: t.files.masterTitle,
              desc: t.files.masterDesc,
              value: draft.enabled,
            },
            {
              key: "allowCustomerUploads" as const,
              title: t.files.customerTitle,
              desc: t.files.customerDesc,
              value: draft.allowCustomerUploads,
            },
            {
              key: "allowAgentUploads" as const,
              title: t.files.agentTitle,
              desc: t.files.agentDesc,
              value: draft.allowAgentUploads,
            },
          ].map((item) => (
            <div
              key={item.key}
              className="flex flex-wrap items-center justify-between gap-4 rounded border border-zinc-200 p-4"
            >
              <div>
                <div className="text-sm font-semibold text-zinc-950">
                  {item.title}
                </div>
                <p className="mt-0.5 text-xs text-zinc-500">{item.desc}</p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setDraft((prev) => ({
                    ...prev,
                    [item.key]: !prev[item.key],
                  }))
                }
                className={`min-w-[88px] rounded border px-3 py-1.5 text-xs font-medium transition-colors ${
                  item.value
                    ? "border-zinc-950 bg-zinc-950 text-white"
                    : "border-zinc-300 bg-zinc-50 text-zinc-600 hover:border-zinc-950"
                }`}
              >
                {item.value ? t.common.enabled : t.common.disabled}
              </button>
            </div>
          ))}
        </div>

        {/* Max File Size */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-zinc-100 pt-5">
          <div>
            <div className="text-sm font-semibold text-zinc-950">
              {t.files.maxSizeLabel}
            </div>
            <p className="mt-0.5 font-mono text-xs text-zinc-500">
              1 MB – 25 MB
            </p>
          </div>
          <div className="inline-flex rounded border border-zinc-200 bg-zinc-50 p-0.5 font-mono text-xs">
            {[1, 2, 5, 10, 25].map((mb) => (
              <button
                key={mb}
                type="button"
                onClick={() =>
                  setDraft((prev) => ({ ...prev, maxFileSizeMb: mb }))
                }
                className={`rounded px-3 py-1.5 font-medium transition-colors ${
                  draft.maxFileSizeMb === mb
                    ? "bg-zinc-950 text-white"
                    : "text-zinc-600 hover:text-zinc-950"
                }`}
              >
                {mb} MB
              </button>
            ))}
          </div>
        </div>

        {/* Safe Extension Allowlist */}
        <div className="border-t border-zinc-100 pt-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-zinc-950">
            <Paperclip className="h-4 w-4" strokeWidth={1.75} />
            {t.files.extensionsTitle}
          </div>
          <p className="mt-1 text-xs text-zinc-500">{t.files.extensionsDesc}</p>

          <div className="mt-3 flex flex-wrap gap-2">
            {safeCatalog.map((ext) => {
              const active = draft.allowedExtensions.includes(ext);
              async function handleBanIp(e: React.FormEvent) {
    e.preventDefault();
    if (!ipInput.trim()) return;
    setBanningIp(true);
    try {
      await apiFetch("/v1/security/banned-ips", {
        method: "POST",
        body: JSON.stringify({
          ipAddress: ipInput.trim(),
          reason: banReason.trim() || null,
        }),
      });
      setIpInput("");
      setBanReason("");
      await onRefresh();
      onNotify(t.files.toastIpBanned);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to ban IP.");
    } finally {
      setBanningIp(false);
    }
  }

  async function handleUnbanIp(ip: string) {
    try {
      await apiFetch(`/v1/security/banned-ips/${encodeURIComponent(ip)}`, {
        method: "DELETE",
      });
      await onRefresh();
      onNotify(t.files.toastIpUnbanned);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to unban IP.");
    }
  }

  return (
                <button
                  key={ext}
                  type="button"
                  onClick={() => toggleExtension(ext)}
                  className={`inline-flex items-center gap-1.5 rounded border px-3 py-1.5 font-mono text-xs font-medium transition-colors ${
                    active
                      ? "border-zinc-950 bg-zinc-950 text-white"
                      : "border-zinc-200 bg-zinc-50 text-zinc-500 hover:border-zinc-400 hover:text-zinc-900"
                  }`}
                >
                  {active && <Check className="h-3 w-3" strokeWidth={2} />}.{ext}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end border-t border-zinc-100 pt-5">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded bg-zinc-950 px-4 py-2 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" strokeWidth={1.75} />
            {saving ? t.files.saving : t.files.saveButton}
          </button>
        </div>
      </form>

      {/* Banned IP Addresses Management */}
      <div className="space-y-4 border border-zinc-200 bg-white p-6">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-zinc-950">
            <Ban className="h-4 w-4" strokeWidth={1.75} />
            {t.files.bannedIpsTitle} ({bannedIps.length})
          </div>
          <p className="mt-1 text-xs text-zinc-500">{t.files.bannedIpsDesc}</p>
        </div>

        <form
          onSubmit={handleBanIp}
          className="grid grid-cols-1 gap-2.5 md:grid-cols-12"
        >
          <input
            type="text"
            required
            value={ipInput}
            onChange={(e) => setIpInput(e.target.value)}
            placeholder={t.files.ipPlaceholder}
            className="rounded border border-zinc-300 bg-white px-3 py-2 font-mono text-xs text-zinc-950 focus:border-zinc-950 focus:outline-none md:col-span-4"
          />
          <input
            type="text"
            value={banReason}
            onChange={(e) => setBanReason(e.target.value)}
            placeholder={t.files.banReasonPlaceholder}
            className="rounded border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-950 focus:border-zinc-950 focus:outline-none md:col-span-6"
          />
          <button
            type="submit"
            disabled={banningIp || !ipInput.trim()}
            className="inline-flex items-center justify-center gap-1.5 rounded bg-zinc-950 px-3.5 py-2 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50 md:col-span-2"
          >
            <Ban className="h-3.5 w-3.5" strokeWidth={1.75} />
            {t.files.banButton}
          </button>
        </form>

        {bannedIps.length === 0 ? (
          <div className="rounded border border-dashed border-zinc-200 bg-zinc-50 py-6 text-center text-xs text-zinc-400">
            {t.files.noBannedIps}
          </div>
        ) : (
          <div className="divide-y divide-zinc-100 rounded border border-zinc-200">
            {bannedIps.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-zinc-950">
                      {item.ipAddress}
                    </span>
                    <span className="font-mono text-[11px] text-zinc-400">
                      {new Date(item.createdAt).toLocaleString(dateLocale)}
                    </span>
                  </div>
                  {item.reason && (
                    <p className="mt-0.5 text-[11px] text-zinc-500">
                      {item.reason}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => void handleUnbanIp(item.ipAddress)}
                  className="inline-flex items-center gap-1.5 rounded border border-zinc-300 bg-white px-2.5 py-1 text-xs font-medium text-zinc-800 hover:border-zinc-950 hover:text-zinc-950"
                >
                  <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
                  {t.files.unbanButton}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Security Hardening Info */}
      <div className="border border-zinc-900 bg-zinc-950 p-6 text-white">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-300">
          <ShieldCheck className="h-4 w-4 text-white" strokeWidth={1.75} />
          {t.files.securityTitle}
        </div>
        <ul className="mt-3 space-y-2 text-xs leading-relaxed text-zinc-300">
          {t.files.securityPoints.map((point) => (
            <li key={point} className="flex items-start gap-2">
              <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-zinc-400" />
              <span>{point}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
