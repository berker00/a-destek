"use client";

import { useState } from "react";
import { Plus, Trash2, UserPlus } from "lucide-react";
import {
  apiFetch,
  type AuthUser,
  type CannedResponseDto,
  type LicenseStateDto,
} from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { RoleBadge } from "./badges";
import { MonoSelect } from "./mono-select";

interface TeamViewProps {
  currentUser: AuthUser;
  agents: AuthUser[];
  cannedResponses: CannedResponseDto[];
  license: LicenseStateDto | null;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function TeamView({
  currentUser,
  agents,
  cannedResponses,
  license,
  onRefresh,
  onNotify,
}: TeamViewProps) {
  const { t } = useI18n();
  const isAdmin = currentUser.role === "owner" || currentUser.role === "admin";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"agent" | "admin" | "department_staff">(
    "agent"
  );
  const [submitting, setSubmitting] = useState(false);

  const [cTitle, setCTitle] = useState("");
  const [cShortcut, setCShortcut] = useState("");
  const [cBody, setCBody] = useState("");
  const [savingCanned, setSavingCanned] = useState(false);

  async function handleCreateAgent(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch("/v1/agents", {
        method: "POST",
        body: JSON.stringify({ name, email, password, role }),
      });
      setName("");
      setEmail("");
      setPassword("");
      await onRefresh();
      onNotify(t.team.toastAgentAdded);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to add agent.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteAgent(id: string) {
    try {
      await apiFetch(`/v1/agents/${id}`, { method: "DELETE" });
      await onRefresh();
      onNotify(t.team.toastAgentRemoved);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to remove agent.");
    }
  }

  async function handleCreateCanned(e: React.FormEvent) {
    e.preventDefault();
    setSavingCanned(true);
    try {
      await apiFetch("/v1/canned-responses", {
        method: "POST",
        body: JSON.stringify({
          title: cTitle,
          shortcut: cShortcut,
          body: cBody,
        }),
      });
      setCTitle("");
      setCShortcut("");
      setCBody("");
      await onRefresh();
      onNotify(t.team.toastCannedSaved);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to save template.");
    } finally {
      setSavingCanned(false);
    }
  }

  async function handleDeleteCanned(id: string) {
    try {
      await apiFetch(`/v1/canned-responses/${id}`, { method: "DELETE" });
      await onRefresh();
      onNotify(t.team.toastCannedDeleted);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="border border-zinc-200 bg-white p-4 sm:p-5">
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-zinc-950">
              {t.team.title}
            </h2>
            <p className="text-xs text-zinc-500">{t.team.subtitle}</p>
          </div>
          <div className="font-mono text-xs text-zinc-500">
            {agents.length} /{" "}
            {license?.limits.maxAgents === null
              ? t.common.unlimited
              : (license?.limits.maxAgents ?? 3)}{" "}
            {t.team.seats}
          </div>
        </div>

        {isAdmin && (
          <form
            onSubmit={handleCreateAgent}
            className="mb-5 grid grid-cols-1 gap-2.5 border-b border-zinc-100 pb-5 sm:grid-cols-2 lg:grid-cols-5"
          >
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.team.agentName}
              className="rounded border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
            />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t.team.agentEmail}
              className="rounded border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
            />
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t.team.tempPassword}
              className="rounded border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
            />
            <MonoSelect
              size="md"
              value={role}
              onChange={(val) =>
                setRole(val as "agent" | "admin" | "department_staff")
              }
              options={[
                { value: "agent", label: t.roles.agent },
                { value: "department_staff", label: t.roles.department_staff },
                { value: "admin", label: t.roles.admin },
              ]}
            />
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-1.5 rounded bg-zinc-950 px-3 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50 sm:col-span-2 lg:col-span-1"
            >
              <UserPlus className="h-4 w-4" strokeWidth={1.75} />
              {t.team.addAgent}
            </button>
          </form>
        )}

        <div className="divide-y divide-zinc-100">
          {agents.map((agent) => (
            <div
              key={agent.id}
              className="flex flex-col gap-2.5 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <div className="truncate text-sm font-medium text-zinc-950">
                  {agent.name}
                </div>
                <div className="truncate font-mono text-xs text-zinc-500">
                  {agent.email}
                </div>
              </div>
              <div className="flex shrink-0 items-center justify-between gap-2.5 sm:justify-end">
                <RoleBadge role={agent.role} />
                {isAdmin &&
                  agent.role !== "owner" &&
                  agent.id !== currentUser.id && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteAgent(agent.id)}
                      className="rounded border border-zinc-200 p-1.5 text-zinc-500 hover:border-zinc-950 hover:text-zinc-950"
                      title={t.team.removeAgent}
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </button>
                  )}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="border border-zinc-200 bg-white p-4 sm:p-5">
        <div className="mb-4">
          <h2 className="text-sm font-semibold text-zinc-950">
            {t.team.cannedTitle}
          </h2>
          <p className="text-xs text-zinc-500">{t.team.cannedSub}</p>
        </div>

        <form
          onSubmit={handleCreateCanned}
          className="mb-5 space-y-2.5 border-b border-zinc-100 pb-5"
        >
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            <input
              type="text"
              required
              value={cTitle}
              onChange={(e) => setCTitle(e.target.value)}
              placeholder={t.team.templateTitle}
              className="rounded border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
            />
            <input
              type="text"
              required
              pattern="[a-z0-9_-]+"
              value={cShortcut}
              onChange={(e) => setCShortcut(e.target.value.toLowerCase())}
              placeholder={t.team.shortcutPlaceholder}
              className="rounded border border-zinc-300 bg-white px-3 py-2 font-mono text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
            />
          </div>
          <textarea
            rows={2}
            required
            value={cBody}
            onChange={(e) => setCBody(e.target.value)}
            placeholder={t.team.bodyPlaceholder}
            className="w-full rounded border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
          />
          <button
            type="submit"
            disabled={savingCanned}
            className="inline-flex items-center gap-1.5 rounded bg-zinc-950 px-3.5 py-2 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
            {t.team.saveTemplate}
          </button>
        </form>

        <div className="divide-y divide-zinc-100">
          {cannedResponses.length === 0 ? (
            <div className="py-6 text-center text-xs text-zinc-400">
              {t.team.emptyCanned}
            </div>
          ) : (
            cannedResponses.map((item) => (
              <div
                key={item.id}
                className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-zinc-950">
                      {item.title}
                    </span>
                    <span className="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 font-mono text-[11px] text-zinc-600">
                      /{item.shortcut}
                    </span>
                  </div>
                  <p className="mt-1 break-words text-xs text-zinc-600">
                    {item.body}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDeleteCanned(item.id)}
                  className="self-end rounded border border-zinc-200 p-1.5 text-zinc-500 hover:border-zinc-950 hover:text-zinc-950 sm:self-start"
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
