"use client";

import { useState } from "react";
import { Plus, Trash2, Webhook } from "lucide-react";
import {
  apiFetch,
  type LicenseStateDto,
  type ProjectDto,
  type WebhookDto,
} from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { MonoSelect } from "./mono-select";

interface WebhooksViewProps {
  projects: ProjectDto[];
  webhooks: WebhookDto[];
  license: LicenseStateDto | null;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

const ALL_EVENTS = [
  "ticket.created",
  "ticket.replied",
  "ticket.updated",
  "ticket.closed",
] as const;

export function WebhooksView({
  projects,
  webhooks,
  license,
  onRefresh,
  onNotify,
}: WebhooksViewProps) {
  const { t } = useI18n();
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [url, setUrl] = useState("");
  const [events, setEvents] = useState<string[]>([
    "ticket.created",
    "ticket.replied",
  ]);
  const [submitting, setSubmitting] = useState(false);

  function toggleEvent(ev: string) {
    setEvents((prev) =>
      prev.includes(ev) ? prev.filter((item) => item !== ev) : [...prev, ev]
    );
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!projectId || events.length === 0) return;
    setSubmitting(true);
    try {
      await apiFetch("/v1/webhooks", {
        method: "POST",
        body: JSON.stringify({ projectId, url, events }),
      });
      setUrl("");
      await onRefresh();
      onNotify(t.webhooks.toastCreated);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to create webhook.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      await apiFetch(`/v1/webhooks/${id}`, { method: "DELETE" });
      await onRefresh();
      onNotify(t.webhooks.toastDeleted);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleCreate}
        className="border border-zinc-200 bg-white p-5"
      >
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-zinc-950">
              {t.webhooks.title}
            </h2>
            <p className="text-xs text-zinc-500">{t.webhooks.subtitle}</p>
          </div>
          <div className="font-mono text-xs text-zinc-500">
            {webhooks.length} /{" "}
            {license?.limits.maxWebhooks === null
              ? t.common.unlimited
              : (license?.limits.maxWebhooks ?? 1)}{" "}
            {t.webhooks.endpoints}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <MonoSelect
            size="md"
            value={projectId}
            onChange={(val) => setProjectId(val)}
            options={projects.map((p) => ({ value: p.id, label: p.name }))}
          />

          <input
            type="url"
            required
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder={t.webhooks.urlPlaceholder}
            className="rounded border border-zinc-300 bg-white px-3 py-2 font-mono text-xs text-zinc-950 focus:border-zinc-950 focus:outline-none md:col-span-2"
          />
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {ALL_EVENTS.map((ev) => {
              const checked = events.includes(ev);
              return (
                <button
                  key={ev}
                  type="button"
                  onClick={() => toggleEvent(ev)}
                  className={`rounded border px-2.5 py-1 font-mono text-[11px] transition-colors ${
                    checked
                      ? "border-zinc-950 bg-zinc-950 text-white"
                      : "border-zinc-200 bg-zinc-50 text-zinc-600 hover:border-zinc-400"
                  }`}
                >
                  {ev}
                </button>
              );
            })}
          </div>

          <button
            type="submit"
            disabled={submitting || events.length === 0}
            className="inline-flex items-center gap-1.5 rounded bg-zinc-950 px-4 py-2 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
            {t.webhooks.registerButton}
          </button>
        </div>
      </form>

      <div className="border border-zinc-200 bg-white">
        <div className="border-b border-zinc-200 px-5 py-3 text-xs font-medium uppercase tracking-wider text-zinc-500">
          {t.webhooks.activeEndpoints} ({webhooks.length})
        </div>
        <div className="divide-y divide-zinc-100">
          {webhooks.length === 0 ? (
            <div className="flex flex-col items-center gap-2 p-10 text-center">
              <Webhook className="h-6 w-6 text-zinc-300" strokeWidth={1.5} />
              <p className="text-xs text-zinc-500">{t.webhooks.empty}</p>
            </div>
          ) : (
            webhooks.map((hook) => (
              <div
                key={hook.id}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
              >
                <div className="space-y-1">
                  <div className="font-mono text-xs font-medium text-zinc-950">
                    {hook.url}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {hook.events.map((ev) => (
                      <span
                        key={ev}
                        className="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 font-mono text-[10px] text-zinc-600"
                      >
                        {ev}
                      </span>
                    ))}
                    <span className="font-mono text-[10px] text-zinc-400">
                      Secret: {hook.secret.slice(0, 14)}...
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  {hook.lastStatusCode !== null && (
                    <span className="rounded border border-zinc-200 bg-zinc-50 px-2 py-0.5 font-mono text-[11px] text-zinc-700">
                      HTTP {hook.lastStatusCode}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleDelete(hook.id)}
                    className="rounded border border-zinc-200 p-1.5 text-zinc-500 hover:border-zinc-950 hover:text-zinc-950"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
