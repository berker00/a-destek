"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Archive,
  ArrowUpRight,
  Ban,
  Bot,
  Building2,
  Clock,
  Globe,
  Inbox,
  KeyRound,
  Layers,
  Paperclip,
  RefreshCw,
  ShieldCheck,
  Users,
  Webhook,
} from "lucide-react";
import {
  API_URL,
  apiFetch,
  getStoredToken,
  type DashboardOverviewDto,
} from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { PriorityBadge, RoleBadge, StatusBadge, TierBadge } from "./badges";

interface AdminDashboardViewProps {
  onOpenTicket: (ticketId: string) => void;
  onOpenInternalRequest: (requestId: string) => void;
  onNavigate: (
    section:
      | "tickets"
      | "internal"
      | "projects"
      | "team"
      | "files"
      | "webhooks"
      | "license"
  ) => void;
  onNotify: (msg: string) => void;
}

export function AdminDashboardView({
  onOpenTicket,
  onOpenInternalRequest,
  onNavigate,
  onNotify,
}: AdminDashboardViewProps) {
  const { locale, t } = useI18n();
  const dateLocale = locale === "tr" ? "tr-TR" : "en-US";
  const [data, setData] = useState<DashboardOverviewDto | null>(null);
  const [loading, setLoading] = useState(true);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<DashboardOverviewDto>("/v1/dashboard/overview");
      setData(res);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : "Failed to load dashboard overview."
      );
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  // Keep dashboard live-updated via SSE when tickets or internal requests change
  useEffect(() => {
    const token = getStoredToken();
    if (!token) return;
    const es = new EventSource(
      `${API_URL}/v1/live/stream?token=${encodeURIComponent(token)}`
    );
    es.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data) as { type?: string };
        if (msg.type === "ticket_event" || msg.type === "internal_event") {
          void loadOverview();
        }
      } catch {
        // ignore
      }
    };
    return () => es.close();
  }, [loadOverview]);

  if (loading && !data) {
    return (
      <div className="flex min-h-[320px] items-center justify-center border border-zinc-200 bg-white text-xs text-zinc-500">
        {t.dashboard.loadingDashboard}
      </div>
    );
  }

  if (!data) return null;

  const totalTickets = Math.max(data.tickets.total, 1);
  const statusRows = [
    {
      key: "open",
      label: t.status.open,
      count: data.tickets.open,
      barCls: "bg-zinc-950",
    },
    {
      key: "in_progress",
      label: t.status.in_progress,
      count: data.tickets.inProgress,
      barCls: "bg-zinc-700",
    },
    {
      key: "waiting_customer",
      label: t.status.waiting_customer,
      count: data.tickets.waitingCustomer,
      barCls: "bg-zinc-500",
    },
    {
      key: "resolved",
      label: t.status.resolved,
      count: data.tickets.resolved,
      barCls: "bg-zinc-400",
    },
    {
      key: "closed",
      label: t.status.closed,
      count: data.tickets.closed,
      barCls: "bg-zinc-300",
    },
  ];

  return (
    <div className="space-y-5">
      {/* Top KPI Cards — Mobile (2 cols), Tablet (3 cols), Desktop (6 cols) */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <button
          type="button"
          onClick={() => onNavigate("tickets")}
          className="group border border-zinc-200 bg-white p-4 text-left transition-colors hover:border-zinc-950"
        >
          <div className="flex items-center justify-between text-zinc-500">
            <span className="text-[11px] font-medium uppercase tracking-wider">
              {t.dashboard.kpiActiveTickets}
            </span>
            <Inbox className="h-4 w-4 text-zinc-900" strokeWidth={1.75} />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-zinc-950">
            {data.tickets.active}
          </div>
          <div className="mt-1 font-mono text-[11px] text-zinc-500">
            {data.tickets.urgentActive} {t.dashboard.kpiUrgentSub}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("tickets")}
          className="group border border-zinc-200 bg-white p-4 text-left transition-colors hover:border-zinc-950"
        >
          <div className="flex items-center justify-between text-zinc-500">
            <span className="text-[11px] font-medium uppercase tracking-wider">
              {t.dashboard.kpiArchivedTickets}
            </span>
            <Archive className="h-4 w-4 text-zinc-700" strokeWidth={1.75} />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-zinc-950">
            {data.tickets.archived}
          </div>
          <div className="mt-1 font-mono text-[11px] text-zinc-500">
            +{data.tickets.createdLast24h} {t.dashboard.kpiLast24hSub}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("internal")}
          className="group border border-zinc-200 bg-white p-4 text-left transition-colors hover:border-zinc-950"
        >
          <div className="flex items-center justify-between text-zinc-500">
            <span className="text-[11px] font-medium uppercase tracking-wider">
              {t.dashboard.kpiInternalActive}
            </span>
            <Building2 className="h-4 w-4 text-zinc-700" strokeWidth={1.75} />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-zinc-950">
            {data.internal.active}
          </div>
          <div className="mt-1 font-mono text-[11px] text-zinc-500">
            {data.internal.departmentsCount} {t.dashboard.kpiDepartmentsSub}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("team")}
          className="group border border-zinc-200 bg-white p-4 text-left transition-colors hover:border-zinc-950"
        >
          <div className="flex items-center justify-between text-zinc-500">
            <span className="text-[11px] font-medium uppercase tracking-wider">
              {t.dashboard.kpiTeamUsers}
            </span>
            <Users className="h-4 w-4 text-zinc-700" strokeWidth={1.75} />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-zinc-950">
            {data.users.total}
          </div>
          <div className="mt-1 font-mono text-[11px] text-zinc-500">
            {data.users.byRole.agent} {t.dashboard.kpiAgentsSub}
          </div>
        </button>

        <div className="border border-zinc-200 bg-white p-4">
          <div className="flex items-center justify-between text-zinc-500">
            <span className="text-[11px] font-medium uppercase tracking-wider">
              {t.dashboard.kpiCustomers}
            </span>
            <ShieldCheck className="h-4 w-4 text-zinc-700" strokeWidth={1.75} />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-zinc-950">
            {data.security.totalCustomers}
          </div>
          <div className="mt-1 font-mono text-[11px] text-zinc-500">
            {data.security.verifiedCustomers} {t.dashboard.kpiVerifiedSub}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate("files")}
          className="group border border-zinc-200 bg-white p-4 text-left transition-colors hover:border-zinc-950"
        >
          <div className="flex items-center justify-between text-zinc-500">
            <span className="text-[11px] font-medium uppercase tracking-wider">
              {t.dashboard.kpiBannedIps}
            </span>
            <Ban className="h-4 w-4 text-zinc-900" strokeWidth={1.75} />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-zinc-950">
            {data.security.bannedIpsCount}
          </div>
          <div className="mt-1 font-mono text-[11px] text-zinc-500">
            {t.dashboard.kpiSecuritySub}
          </div>
        </button>
      </div>

      {/* Status Distribution & System Health */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="border border-zinc-200 bg-white p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-zinc-950">
                {t.dashboard.statusBreakdownTitle}
              </h2>
              <p className="text-xs text-zinc-500">
                {t.dashboard.statusBreakdownSub}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadOverview()}
              className="inline-flex items-center gap-1.5 rounded border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:border-zinc-950 hover:text-zinc-950"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                strokeWidth={1.75}
              />
              {t.common.refresh}
            </button>
          </div>

          {/* Monochrome Proportional Stacked Bar */}
          <div className="mt-4 flex h-2.5 w-full overflow-hidden rounded bg-zinc-100">
            {statusRows.map((row) =>
              row.count > 0 ? (
                <div
                  key={row.key}
                  style={{ width: `${(row.count / totalTickets) * 100}%` }}
                  className={`${row.barCls} h-full transition-all`}
                  title={`${row.label}: ${row.count}`}
                />
              ) : null
            )}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            {statusRows.map((row) => (
              <div
                key={row.key}
                className="rounded border border-zinc-200 bg-zinc-50/70 p-2.5"
              >
                <div className="flex items-center gap-1.5 text-[11px] text-zinc-600">
                  <span className={`h-2 w-2 rounded-full ${row.barCls}`} />
                  <span className="truncate">{row.label}</span>
                </div>
                <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-zinc-950">
                  {row.count}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-zinc-100 pt-3 text-xs text-zinc-600">
            <span className="inline-flex items-center gap-1.5 rounded border border-zinc-200 bg-zinc-50 px-2.5 py-1 font-mono text-[11px]">
              {t.dashboard.unassignedLabel}:{" "}
              <strong className="text-zinc-950">
                {data.tickets.unassignedActive}
              </strong>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded border border-zinc-200 bg-zinc-50 px-2.5 py-1 font-mono text-[11px]">
              <Clock className="h-3 w-3 text-zinc-500" strokeWidth={1.75} />
              {t.dashboard.timedOutLabel}:{" "}
              <strong className="text-zinc-950">{data.tickets.timedOut}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded border border-zinc-200 bg-zinc-50 px-2.5 py-1 font-mono text-[11px]">
              {t.tickets.kpiTotal}:{" "}
              <strong className="text-zinc-950">{data.tickets.total}</strong>
            </span>
          </div>
        </div>

        {/* System Health & Subsystems */}
        <div className="border border-zinc-200 bg-white p-5 lg:col-span-5">
          <h2 className="text-sm font-semibold text-zinc-950">
            {t.dashboard.systemHealthTitle}
          </h2>
          <p className="text-xs text-zinc-500">
            {t.dashboard.systemHealthSub}
          </p>

          <div className="mt-4 divide-y divide-zinc-100 text-xs">
            <div className="flex items-center justify-between py-2.5">
              <span className="inline-flex items-center gap-2 text-zinc-700">
                <Bot className="h-4 w-4 text-zinc-900" strokeWidth={1.75} />
                {t.dashboard.modWelcomeBot}
              </span>
              <span
                className={`rounded px-2 py-0.5 font-mono text-[10px] font-medium ${
                  data.security.welcomeBotEnabled
                    ? "bg-zinc-950 text-white"
                    : "bg-zinc-100 text-zinc-500"
                }`}
              >
                {data.security.welcomeBotEnabled
                  ? t.common.enabled
                  : t.common.disabled}
              </span>
            </div>

            <div className="flex items-center justify-between py-2.5">
              <span className="inline-flex items-center gap-2 text-zinc-700">
                <Paperclip
                  className="h-4 w-4 text-zinc-900"
                  strokeWidth={1.75}
                />
                {t.dashboard.modFileSharing}
              </span>
              <button
                type="button"
                onClick={() => onNavigate("files")}
                className={`rounded px-2 py-0.5 font-mono text-[10px] font-medium ${
                  data.security.fileSharingEnabled
                    ? "bg-zinc-950 text-white"
                    : "bg-zinc-100 text-zinc-500"
                }`}
              >
                {data.security.fileSharingEnabled
                  ? t.common.enabled
                  : t.common.disabled}
              </button>
            </div>

            <div className="flex items-center justify-between py-2.5">
              <span className="inline-flex items-center gap-2 text-zinc-700">
                <Clock className="h-4 w-4 text-zinc-900" strokeWidth={1.75} />
                {t.dashboard.modTimeout}
              </span>
              <span className="font-mono font-semibold text-zinc-950">
                {data.security.inactivityTimeoutMinutes} dk
              </span>
            </div>

            <div className="flex items-center justify-between py-2.5">
              <span className="inline-flex items-center gap-2 text-zinc-700">
                <Webhook className="h-4 w-4 text-zinc-900" strokeWidth={1.75} />
                {t.dashboard.modWebhooks}
              </span>
              <button
                type="button"
                onClick={() => onNavigate("webhooks")}
                className="font-mono font-semibold text-zinc-950 hover:underline"
              >
                {data.platform.activeWebhooksCount} /{" "}
                {data.platform.webhooksCount}
              </button>
            </div>

            <div className="flex items-center justify-between py-2.5">
              <span className="inline-flex items-center gap-2 text-zinc-700">
                <Layers className="h-4 w-4 text-zinc-900" strokeWidth={1.75} />
                {t.dashboard.modProjects}
              </span>
              <button
                type="button"
                onClick={() => onNavigate("projects")}
                className="font-mono font-semibold text-zinc-950 hover:underline"
              >
                {data.platform.projectsCount}
              </button>
            </div>

            <div className="flex items-center justify-between pt-2.5">
              <span className="inline-flex items-center gap-2 text-zinc-700">
                <KeyRound
                  className="h-4 w-4 text-zinc-900"
                  strokeWidth={1.75}
                />
                {t.dashboard.modLicense}
              </span>
              <button
                type="button"
                onClick={() => onNavigate("license")}
                className="hover:opacity-80"
              >
                <TierBadge tier={data.platform.licenseTier} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Live Active Queues (Customer Tickets + Internal Desk) */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="border border-zinc-200 bg-white xl:col-span-7">
          <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-zinc-950">
              {t.dashboard.recentActiveTitle} ({data.tickets.active})
            </h2>
            <button
              type="button"
              onClick={() => onNavigate("tickets")}
              className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 hover:text-zinc-950"
            >
              {t.dashboard.viewAllTickets}
              <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </div>

          <div className="divide-y divide-zinc-100">
            {data.recentActiveTickets.length === 0 ? (
              <div className="p-8 text-center text-xs text-zinc-400">
                {t.dashboard.recentActiveEmpty}
              </div>
            ) : (
              data.recentActiveTickets.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpenTicket(item.id)}
                  className="flex w-full flex-col gap-2 px-5 py-3.5 text-left transition-colors hover:bg-zinc-50 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-zinc-500">
                      <span className="font-semibold text-zinc-950">
                        {item.publicCode}
                      </span>
                      <span>·</span>
                      <span className="truncate">{item.projectName}</span>
                      {item.ipAddress && (
                        <>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1">
                            <Globe className="h-3 w-3" strokeWidth={1.75} />
                            {item.ipAddress}
                          </span>
                        </>
                      )}
                    </div>
                    <div className="mt-1 truncate text-sm font-medium text-zinc-950">
                      {item.subject}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                      <span className="truncate">
                        {item.customerName || item.customerEmail}
                      </span>
                      <span>·</span>
                      <span>
                        {item.assigneeName || t.tickets.unassigned}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:flex-col sm:items-end">
                    <div className="flex items-center gap-1.5">
                      <PriorityBadge priority={item.priority} />
                      <StatusBadge status={item.status} />
                    </div>
                    <span className="font-mono text-[10px] text-zinc-400">
                      {new Date(item.updatedAt).toLocaleString(dateLocale)}
                    </span>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="border border-zinc-200 bg-white xl:col-span-5">
          <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-zinc-950">
              {t.dashboard.recentInternalTitle} ({data.internal.active})
            </h2>
            <button
              type="button"
              onClick={() => onNavigate("internal")}
              className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 hover:text-zinc-950"
            >
              {t.dashboard.viewAllInternal}
              <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </div>

          <div className="divide-y divide-zinc-100">
            {data.recentActiveInternal.length === 0 ? (
              <div className="p-8 text-center text-xs text-zinc-400">
                {t.dashboard.recentInternalEmpty}
              </div>
            ) : (
              data.recentActiveInternal.map((req) => (
                <button
                  key={req.id}
                  type="button"
                  onClick={() => onOpenInternalRequest(req.id)}
                  className="flex w-full flex-col gap-1.5 px-5 py-3.5 text-left transition-colors hover:bg-zinc-50"
                >
                  <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-zinc-500">
                    <span>
                      INT-{req.requestNumber} · {req.departmentName}
                    </span>
                    <span>
                      {new Date(req.updatedAt).toLocaleDateString(dateLocale)}
                    </span>
                  </div>
                  <div className="truncate text-sm font-medium text-zinc-950">
                    {req.subject}
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs text-zinc-500">
                    <span className="truncate">{req.requesterName}</span>
                    <PriorityBadge priority={req.priority} />
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Team Roster & Connected Projects */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="border border-zinc-200 bg-white lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 px-5 py-3.5">
            <div>
              <h2 className="text-sm font-semibold text-zinc-950">
                {t.dashboard.teamOverviewTitle}
              </h2>
              <p className="text-xs text-zinc-500">
                {t.dashboard.teamOverviewSub}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("team")}
              className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 hover:text-zinc-950"
            >
              {t.dashboard.manageTeam}
              <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </div>

          <div className="flex flex-wrap gap-2 border-b border-zinc-100 bg-zinc-50 px-5 py-2.5">
            {(
              [
                "owner",
                "admin",
                "agent",
                "department_staff",
              ] as const
            ).map((roleKey) => (
              <div
                key={roleKey}
                className="inline-flex items-center gap-1.5 rounded border border-zinc-200 bg-white px-2 py-1 text-[11px]"
              >
                <RoleBadge role={roleKey} compact />
                <span className="font-mono font-semibold text-zinc-950">
                  {data.users.byRole[roleKey]}
                </span>
              </div>
            ))}
          </div>

          <div className="divide-y divide-zinc-100">
            {data.users.members.map((m) => (
              <div
                key={m.id}
                className="flex flex-col gap-2 px-5 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-zinc-950">
                    {m.name}
                  </div>
                  <div className="truncate font-mono text-xs text-zinc-500">
                    {m.email}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {m.role !== "department_staff" && (
                    <span className="rounded border border-zinc-200 bg-zinc-50 px-2 py-0.5 font-mono text-[11px] text-zinc-700">
                      {m.activeTicketCount} {t.dashboard.activeLoadSuffix}
                    </span>
                  )}
                  <RoleBadge role={m.role} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="border border-zinc-200 bg-white lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 px-5 py-3.5">
            <div>
              <h2 className="text-sm font-semibold text-zinc-950">
                {t.dashboard.projectsOverviewTitle}
              </h2>
              <p className="text-xs text-zinc-500">
                {t.dashboard.projectsOverviewSub}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("projects")}
              className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 hover:text-zinc-950"
            >
              {t.dashboard.manageProjects}
              <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </div>

          <div className="divide-y divide-zinc-100">
            {data.platform.projects.map((p) => (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium text-zinc-950">
                      {p.name}
                    </span>
                    <span className="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 font-mono text-[10px] uppercase text-zinc-600">
                      {p.widgetLocale}
                    </span>
                  </div>
                  <div className="truncate font-mono text-xs text-zinc-400">
                    {p.domain || "—"}
                  </div>
                </div>
                <div className="flex items-center gap-2 font-mono text-xs">
                  <span className="rounded border border-zinc-950 bg-zinc-950 px-2 py-0.5 text-white">
                    {p.activeTickets} {t.dashboard.activeShort}
                  </span>
                  <span className="rounded border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-zinc-700">
                    {p.totalTickets} {t.dashboard.totalShort}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
