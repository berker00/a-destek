"use client";

import { useState } from "react";
import {
  Check,
  Code2,
  Copy,
  Globe,
  Key,
  Languages,
  Lock,
  Plus,
  RefreshCcw,
  Trash2,
} from "lucide-react";
import {
  API_URL,
  WIDGET_URL,
  apiFetch,
  type LicenseStateDto,
  type ProjectDto,
} from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { MonoSelect } from "./mono-select";

interface ProjectsViewProps {
  projects: ProjectDto[];
  license: LicenseStateDto | null;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
  onOpenLicense: () => void;
}

export function ProjectsView({
  projects,
  license,
  onRefresh,
  onNotify,
  onOpenLicense,
}: ProjectsViewProps) {
  const { t } = useI18n();
  const [name, setName] = useState("");
  const [domain, setDomain] = useState("");
  const [widgetTitle, setWidgetTitle] = useState("Destek");
  const [widgetLocale, setWidgetLocale] = useState<"tr" | "en">("tr");
  const [creating, setCreating] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(
    projects[0]?.id ?? null
  );
  const [snippetTab, setSnippetTab] = useState<
    "script" | "sdk" | "wordpress" | "curl"
  >("script");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const selected =
    projects.find((p) => p.id === selectedId) ?? projects[0] ?? null;
  const canWhiteLabel = license?.features.includes("white_label") ?? false;
  const canCustomCss = license?.features.includes("custom_css") ?? false;

  async function copyText(id: string, value: string) {
    await navigator.clipboard.writeText(value);
    setCopiedKey(id);
    setTimeout(() => setCopiedKey(null), 1500);
    onNotify(t.common.copied);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await apiFetch<{ project: ProjectDto }>("/v1/projects", {
        method: "POST",
        body: JSON.stringify({
          name,
          domain: domain || null,
          widgetTitle,
          widgetLocale,
        }),
      });
      setName("");
      setDomain("");
      setSelectedId(res.project.id);
      await onRefresh();
      onNotify(t.projects.toastCreated);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to create project.");
    } finally {
      setCreating(false);
    }
  }

  async function handleChangeWidgetLocale(
    project: ProjectDto,
    nextLocale: "tr" | "en"
  ) {
    try {
      await apiFetch(`/v1/projects/${project.id}`, {
        method: "PATCH",
        body: JSON.stringify({ widgetLocale: nextLocale }),
      });
      await onRefresh();
      onNotify(t.projects.toastLocaleUpdated);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Update failed.");
    }
  }

  async function handleToggleWhiteLabel(project: ProjectDto) {
    if (!canWhiteLabel) {
      onOpenLicense();
      return;
    }
    try {
      await apiFetch(`/v1/projects/${project.id}`, {
        method: "PATCH",
        body: JSON.stringify({ hideBranding: !project.hideBranding }),
      });
      await onRefresh();
      onNotify(t.projects.toastWhiteLabel);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to update.");
    }
  }

  async function handleRotateKeys(projectId: string) {
    try {
      await apiFetch(`/v1/projects/${projectId}/rotate-keys`, {
        method: "POST",
      });
      await onRefresh();
      onNotify(t.projects.toastRotated);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Key rotation failed.");
    }
  }

  async function handleDelete(projectId: string) {
    try {
      await apiFetch(`/v1/projects/${projectId}`, { method: "DELETE" });
      setSelectedId(null);
      await onRefresh();
      onNotify(t.projects.toastDeleted);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  function getSnippet(project: ProjectDto): string {
    const lang = project.widgetLocale || "tr";
    if (snippetTab === "script") {
      return `<!-- Herhangi bir web sitesinde </body> öncesine ekleyin -->
<script
  src="${WIDGET_URL}"
  data-api-url="${API_URL}"
  data-project-key="${project.apiKey}"
  data-locale="${lang}"
  data-position="${project.widgetPosition}"
  defer
></script>`;
    }
    if (snippetTab === "sdk") {
      return `import { ADestekClient } from "@a-destek/sdk";

const support = new ADestekClient({
  apiUrl: "${API_URL}",
  projectKey: "${project.apiKey}",
});

await support.createTicket({
  subject: "Billing question",
  body: "Need invoice copy for order #4021",
  customer: { email: "user@domain.com", name: "Jane Doe" },
});`;
    }
    if (snippetTab === "wordpress") {
      return `1. WordPress Admin -> Eklentiler üzerinden "A-Destek Support" eklentisini etkinleştirin.
2. Ayarlar -> A-Destek sayfasına gidin ve bilgileri girin:
   - API Base URL : ${API_URL}
   - Project Key  : ${project.apiKey}
   - HMAC Secret  : ${project.hmacSecret}
   - Language     : ${lang.toUpperCase()}
3. Müşteri portalı sayfası için isteğe bağlı kısa kod:
   [a_destek_portal]`;
    }
    return `curl -X POST "${API_URL}/v1/public/tickets" \\
  -H "Content-Type: application/json" \\
  -H "X-ADestek-Key: ${project.apiKey}" \\
  -d '{
    "subject": "API integration inquiry",
    "body": "Hello from any backend language (Python, Go, PHP, .NET, Java).",
    "customer": { "email": "dev@company.com", "name": "Developer" }
  }'`;
  }

  return (
    <div className="space-y-6">
      {/* Create Project Bar */}
      <form
        onSubmit={handleCreate}
        className="border border-zinc-200 bg-white p-5"
      >
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-zinc-950">
              {t.projects.createTitle}
            </h2>
            <p className="text-xs text-zinc-500">{t.projects.createSub}</p>
          </div>
          <div className="font-mono text-xs text-zinc-500">
            {projects.length} /{" "}
            {license?.limits.maxProjects === null
              ? t.common.unlimited
              : (license?.limits.maxProjects ?? 1)}{" "}
            {t.projects.projectsQuota}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-5">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t.projects.namePlaceholder}
            className="rounded border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none"
          />
          <input
            type="text"
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            placeholder={t.projects.domainPlaceholder}
            className="rounded border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none"
          />
          <input
            type="text"
            value={widgetTitle}
            onChange={(e) => setWidgetTitle(e.target.value)}
            placeholder={t.projects.widgetTitlePlaceholder}
            className="rounded border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none"
          />
          <MonoSelect
            size="md"
            value={widgetLocale}
            onChange={(val) => {
              const next = val as "tr" | "en";
              setWidgetLocale(next);
              if (widgetTitle === "Destek" || widgetTitle === "Support") {
                setWidgetTitle(next === "tr" ? "Destek" : "Support");
              }
            }}
            options={[
              { value: "tr", label: "Türkçe (TR)" },
              { value: "en", label: "English (EN)" },
            ]}
          />
          <button
            type="submit"
            disabled={creating}
            className="inline-flex items-center justify-center gap-2 rounded bg-zinc-950 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" strokeWidth={1.75} />
            {creating ? t.projects.creating : t.projects.createButton}
          </button>
        </div>
      </form>

      {/* Projects Grid + Integration Inspector */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-2 lg:col-span-4">
          {projects.map((project) => {
            const active = selected?.id === project.id;
            return (
              <button
                key={project.id}
                type="button"
                onClick={() => setSelectedId(project.id)}
                className={`w-full border p-4 text-left transition-colors ${
                  active
                    ? "border-zinc-950 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                    : "border-zinc-200 bg-white hover:border-zinc-400"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-zinc-950">
                    {project.name}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 font-mono text-[10px] uppercase text-zinc-600">
                      {project.widgetLocale || "tr"}
                    </span>
                    <Globe className="h-4 w-4 text-zinc-400" strokeWidth={1.75} />
                  </div>
                </div>
                <div className="mt-1 font-mono text-[11px] text-zinc-500">
                  {project.domain || project.slug}
                </div>
              </button>
            );
          })}
        </div>

        {selected && (
          <div className="space-y-4 border border-zinc-200 bg-white p-6 lg:col-span-8">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-100 pb-4">
              <div>
                <h3 className="text-base font-semibold text-zinc-950">
                  {selected.name}
                </h3>
                <p className="font-mono text-xs text-zinc-500">
                  Slug: {selected.slug}
                  {selected.domain ? ` · ${selected.domain}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleRotateKeys(selected.id)}
                  className="inline-flex items-center gap-1.5 rounded border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:border-zinc-950 hover:text-zinc-950"
                >
                  <RefreshCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
                  {t.projects.rotateKeys}
                </button>
                {projects.length > 1 && (
                  <button
                    type="button"
                    onClick={() => void handleDelete(selected.id)}
                    className="inline-flex items-center gap-1.5 rounded border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:border-zinc-950 hover:text-zinc-950"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                    {t.common.delete}
                  </button>
                )}
              </div>
            </div>

            {/* Credentials */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="rounded border border-zinc-200 bg-zinc-50 p-3">
                <div className="mb-1 flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                  <span className="inline-flex items-center gap-1">
                    <Key className="h-3 w-3" strokeWidth={1.75} />
                    {t.projects.publicKey}
                  </span>
                  <button
                    type="button"
                    onClick={() => void copyText("apiKey", selected.apiKey)}
                    className="inline-flex items-center gap-1 text-zinc-700 hover:text-zinc-950"
                  >
                    {copiedKey === "apiKey" ? (
                      <Check className="h-3 w-3" strokeWidth={1.75} />
                    ) : (
                      <Copy className="h-3 w-3" strokeWidth={1.75} />
                    )}
                    {t.common.copy}
                  </button>
                </div>
                <div className="truncate font-mono text-xs text-zinc-950">
                  {selected.apiKey}
                </div>
              </div>

              <div className="rounded border border-zinc-200 bg-zinc-50 p-3">
                <div className="mb-1 flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                  <span className="inline-flex items-center gap-1">
                    <Lock className="h-3 w-3" strokeWidth={1.75} />
                    {t.projects.hmacSecret}
                  </span>
                  <button
                    type="button"
                    onClick={() => void copyText("hmac", selected.hmacSecret)}
                    className="inline-flex items-center gap-1 text-zinc-700 hover:text-zinc-950"
                  >
                    {copiedKey === "hmac" ? (
                      <Check className="h-3 w-3" strokeWidth={1.75} />
                    ) : (
                      <Copy className="h-3 w-3" strokeWidth={1.75} />
                    )}
                    {t.common.copy}
                  </button>
                </div>
                <div className="truncate font-mono text-xs text-zinc-950">
                  {selected.hmacSecret}
                </div>
              </div>
            </div>

            {/* Widget Language Setting */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-zinc-200 p-3.5">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-950">
                  <Languages className="h-3.5 w-3.5" strokeWidth={1.75} />
                  {t.projects.widgetLanguageTitle}
                </div>
                <p className="text-[11px] text-zinc-500">
                  {t.projects.widgetLanguageDesc}
                </p>
              </div>
              <div className="inline-flex rounded border border-zinc-200 bg-zinc-50 p-0.5 text-xs">
                {(
                  [
                    ["tr", "Türkçe (TR)"],
                    ["en", "English (EN)"],
                  ] as const
                ).map(([code, label]) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => void handleChangeWidgetLocale(selected, code)}
                    className={`rounded px-3 py-1 font-medium transition-colors ${
                      (selected.widgetLocale || "tr") === code
                        ? "bg-zinc-950 text-white"
                        : "text-zinc-600 hover:text-zinc-950"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Licensed Branding Controls */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="flex items-center justify-between rounded border border-zinc-200 p-3.5">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-950">
                    {t.projects.whiteLabelTitle}
                    {!canWhiteLabel && (
                      <Lock
                        className="h-3 w-3 text-zinc-400"
                        strokeWidth={1.75}
                      />
                    )}
                  </div>
                  <p className="text-[11px] text-zinc-500">
                    {t.projects.whiteLabelDesc}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleToggleWhiteLabel(selected)}
                  className={`rounded border px-3 py-1 text-xs font-medium ${
                    selected.hideBranding && canWhiteLabel
                      ? "border-zinc-950 bg-zinc-950 text-white"
                      : "border-zinc-300 bg-white text-zinc-700 hover:border-zinc-950"
                  }`}
                >
                  {canWhiteLabel
                    ? selected.hideBranding
                      ? t.common.enabled
                      : t.common.disabled
                    : t.tier.pro_lifetime}
                </button>
              </div>

              <div className="flex items-center justify-between rounded border border-zinc-200 p-3.5">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-950">
                    {t.projects.customCssTitle}
                    {!canCustomCss && (
                      <Lock
                        className="h-3 w-3 text-zinc-400"
                        strokeWidth={1.75}
                      />
                    )}
                  </div>
                  <p className="text-[11px] text-zinc-500">
                    {t.projects.customCssDesc}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenLicense}
                  className="rounded border border-zinc-300 bg-white px-3 py-1 text-xs font-medium text-zinc-700 hover:border-zinc-950"
                >
                  {canCustomCss ? t.common.unlocked : t.tier.agency_lifetime}
                </button>
              </div>
            </div>

            {/* Universal Integration Snippets */}
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-700">
                  <Code2 className="h-4 w-4" strokeWidth={1.75} />
                  {t.projects.snippetsTitle}
                </div>

                <div className="inline-flex rounded border border-zinc-200 bg-zinc-50 p-0.5 text-xs">
                  {(
                    [
                      ["script", t.projects.tabScript],
                      ["wordpress", t.projects.tabWordpress],
                      ["sdk", t.projects.tabSdk],
                      ["curl", t.projects.tabCurl],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setSnippetTab(id)}
                      className={`rounded px-2.5 py-1 font-medium transition-colors ${
                        snippetTab === id
                          ? "bg-zinc-950 text-white"
                          : "text-zinc-600 hover:text-zinc-950"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative rounded border border-zinc-900 bg-zinc-950 p-4 text-zinc-100">
                <button
                  type="button"
                  onClick={() => void copyText("snippet", getSnippet(selected))}
                  className="absolute right-3 top-3 inline-flex items-center gap-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-200 hover:border-zinc-500"
                >
                  {copiedKey === "snippet" ? (
                    <Check className="h-3 w-3" strokeWidth={1.75} />
                  ) : (
                    <Copy className="h-3 w-3" strokeWidth={1.75} />
                  )}
                  {t.common.copy}
                </button>
                <pre className="overflow-x-auto pr-16 font-mono text-xs leading-relaxed">
                  {getSnippet(selected)}
                </pre>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
