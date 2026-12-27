"use client";

import { useCallback, useEffect, useState } from "react";
import {
  BookOpen,
  Building2,
  Inbox,
  KeyRound,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Shield,
  Users,
  Webhook,
  X,
} from "lucide-react";
import {
  API_URL,
  apiFetch,
  setStoredToken,
  type AuthUser,
  type BannedIpDto,
  type CannedResponseDto,
  type DepartmentDto,
  type FileSharingConfigDto,
  type LicenseResponseDto,
  type ProjectDto,
  type WebhookDto,
} from "@/lib/api";
import { LanguageSwitcher, useI18n } from "@/lib/i18n";
import { BrandLogo, RoleBadge, TierBadge } from "./badges";
import { AdminDashboardView } from "./admin-dashboard-view";
import { AppFooter } from "./app-footer";
import { FilesView } from "./files-view";
import { InternalDeskView } from "./internal-desk-view";
import { LicenseView } from "./license-view";
import { ProjectsView } from "./projects-view";
import { TeamView } from "./team-view";
import { TicketsView } from "./tickets-view";
import { WebhooksView } from "./webhooks-view";

type NavSection =
  | "dashboard"
  | "tickets"
  | "internal"
  | "projects"
  | "team"
  | "files"
  | "webhooks"
  | "license";

interface DashboardShellProps {
  user: AuthUser;
  onLogout: () => void;
}

export function DashboardShell({ user, onLogout }: DashboardShellProps) {
  const { t } = useI18n();
  const isAdmin = user.role === "owner" || user.role === "admin";
  const isDeptStaff = user.role === "department_staff";
  const [section, setSection] = useState<NavSection>(
    isAdmin ? "dashboard" : isDeptStaff ? "internal" : "tickets"
  );
  const [focusedTicketId, setFocusedTicketId] = useState<string | null>(null);
  const [focusedInternalId, setFocusedInternalId] = useState<string | null>(
    null
  );
  const [projects, setProjects] = useState<ProjectDto[]>([]);
  const [agents, setAgents] = useState<AuthUser[]>([]);
  const [departments, setDepartments] = useState<DepartmentDto[]>([]);
  const [canned, setCanned] = useState<CannedResponseDto[]>([]);
  const [webhooks, setWebhooks] = useState<WebhookDto[]>([]);
  const [licenseData, setLicenseData] = useState<LicenseResponseDto | null>(
    null
  );
  const [fileConfig, setFileConfig] = useState<FileSharingConfigDto | null>(
    null
  );
  const [safeExtensions, setSafeExtensions] = useState<string[]>([]);
  const [bannedIps, setBannedIps] = useState<BannedIpDto[]>([]);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3600);
    return () => clearTimeout(timer);
  }, [toast]);

  const loadWorkspace = useCallback(async () => {
    try {
      const [
        projRes,
        agentsRes,
        deptsRes,
        cannedRes,
        hooksRes,
        licRes,
        filesRes,
        bannedRes,
      ] = await Promise.all([
        apiFetch<{ projects: ProjectDto[] }>("/v1/projects"),
        apiFetch<{ agents: AuthUser[] }>("/v1/agents"),
        apiFetch<{ departments: DepartmentDto[] }>("/v1/departments"),
        apiFetch<{ cannedResponses: CannedResponseDto[] }>(
          "/v1/canned-responses"
        ),
        isAdmin
          ? apiFetch<{ webhooks: WebhookDto[] }>("/v1/webhooks")
          : Promise.resolve({ webhooks: [] as WebhookDto[] }),
        apiFetch<LicenseResponseDto>("/v1/license"),
        apiFetch<{
          config: FileSharingConfigDto;
          safeExtensionsCatalog: string[];
        }>("/v1/settings/file-sharing"),
        isDeptStaff
          ? Promise.resolve({ bannedIps: [] as BannedIpDto[] })
          : apiFetch<{ bannedIps: BannedIpDto[] }>("/v1/security/banned-ips").catch(
              () => ({ bannedIps: [] as BannedIpDto[] })
            ),
      ]);
      setProjects(projRes.projects);
      setAgents(agentsRes.agents);
      setDepartments(deptsRes.departments);
      setCanned(cannedRes.cannedResponses);
      setWebhooks(hooksRes.webhooks);
      setLicenseData(licRes);
      setFileConfig(filesRes.config);
      setSafeExtensions(filesRes.safeExtensionsCatalog);
      setBannedIps(bannedRes.bannedIps);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to load workspace.");
    }
  }, [isAdmin, isDeptStaff, notify]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  function handleSignOut() {
    setStoredToken(null);
    onLogout();
  }

  const navItems: {
    id: NavSection;
    label: string;
    icon: typeof Inbox;
  }[] = isDeptStaff
    ? [{ id: "internal", label: t.nav.internal, icon: Building2 }]
    : isAdmin
      ? [
          { id: "dashboard", label: t.nav.dashboard, icon: LayoutDashboard },
          { id: "tickets", label: t.nav.tickets, icon: Inbox },
          { id: "internal", label: t.nav.internal, icon: Building2 },
          { id: "projects", label: t.nav.projects, icon: Layers },
          { id: "team", label: t.nav.team, icon: Users },
          { id: "files", label: t.nav.files, icon: Shield },
          { id: "webhooks", label: t.nav.webhooks, icon: Webhook },
          { id: "license", label: t.nav.license, icon: KeyRound },
        ]
      : [
          { id: "tickets", label: t.nav.tickets, icon: Inbox },
          { id: "internal", label: t.nav.internal, icon: Building2 },
          { id: "team", label: t.nav.team, icon: Users },
        ];

  const sectionTitles: Record<NavSection, { title: string; subtitle: string }> =
    {
      dashboard: {
        title: t.headers.dashboardTitle,
        subtitle: t.headers.dashboardSub,
      },
      tickets: {
        title: t.headers.ticketsTitle,
        subtitle: t.headers.ticketsSub,
      },
      internal: {
        title: t.headers.internalTitle,
        subtitle: t.headers.internalSub,
      },
      projects: {
        title: t.headers.projectsTitle,
        subtitle: t.headers.projectsSub,
      },
      team: {
        title: t.headers.teamTitle,
        subtitle: t.headers.teamSub,
      },
      files: {
        title: t.headers.filesTitle,
        subtitle: t.headers.filesSub,
      },
      webhooks: {
        title: t.headers.webhooksTitle,
        subtitle: t.headers.webhooksSub,
      },
      license: {
        title: t.headers.licenseTitle,
        subtitle: t.headers.licenseSub,
      },
    };

  const sidebarContent = (
    <>
      <div className="flex h-14 items-center gap-2 border-b border-zinc-200 px-4">
        <BrandLogo variant="default" className="h-6 w-auto max-w-[144px]" />
        <span className="ml-auto font-mono text-[10px] text-zinc-400">
          v0.1
        </span>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="ml-2 rounded border border-zinc-200 p-1 text-zinc-500 hover:border-zinc-950 hover:text-zinc-950 lg:hidden"
        >
          <X className="h-4 w-4" strokeWidth={1.75} />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSection(item.id);
                setMobileNavOpen(false);
              }}
              className={`flex w-full items-center gap-2.5 rounded px-3 py-2 text-xs font-medium transition-colors ${
                active
                  ? "bg-zinc-950 text-white"
                  : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}

        <div className="pt-4">
          <a
            href={`${API_URL}/docs`}
            target="_blank"
            rel="noreferrer"
            className="flex w-full items-center gap-2.5 rounded px-3 py-2 text-xs font-medium text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-950"
          >
            <BookOpen className="h-4 w-4 shrink-0" strokeWidth={1.75} />
            <span className="truncate">{t.nav.openapi}</span>
          </a>
        </div>
      </nav>

      <div className="border-t border-zinc-200 p-4">
        <div className="mb-3 flex flex-wrap items-center gap-1.5">
          {isAdmin && (
            <TierBadge tier={licenseData?.license.tier ?? "community"} />
          )}
          <RoleBadge role={user.role} compact />
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold text-zinc-950">
              {user.name}
            </div>
            <div className="truncate font-mono text-[11px] text-zinc-500">
              {user.email}
            </div>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            title={t.common.signOut}
            className="rounded border border-zinc-200 p-1.5 text-zinc-500 hover:border-zinc-950 hover:text-zinc-950"
          >
            <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
        </div>
      </div>
    </>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-zinc-50 text-zinc-950">
      {/* Desktop Fixed Monochrome Sidebar */}
      <aside className="hidden w-56 shrink-0 flex-col border-r border-zinc-200 bg-white lg:flex xl:w-60">
        {sidebarContent}
      </aside>

      {/* Compact/Mobile Slide-Over Monochrome Sidebar */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setMobileNavOpen(false)}
            className="fixed inset-0 bg-zinc-950/50"
          />
          <aside className="relative z-50 flex w-64 max-w-[80vw] flex-col border-r border-zinc-200 bg-white shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-zinc-200 bg-white px-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded border border-zinc-200 bg-white text-zinc-700 hover:border-zinc-950 hover:text-zinc-950 lg:hidden"
              aria-label="Menu"
            >
              <Menu className="h-4 w-4" strokeWidth={1.75} />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-semibold tracking-tight text-zinc-950">
                {sectionTitles[section].title}
              </h1>
              <p className="hidden truncate text-[11px] text-zinc-500 sm:block">
                {sectionTitles[section].subtitle}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <LanguageSwitcher />
            <span className="hidden rounded border border-zinc-200 bg-zinc-50 px-2.5 py-1 font-mono text-[11px] text-zinc-600 sm:inline-block">
              {t.common.selfHosted}
            </span>
          </div>
        </header>

        <main
          className={
            section === "tickets" || section === "internal"
              ? "min-h-0 flex-1 overflow-hidden p-2.5 sm:p-4"
              : "min-h-0 flex-1 overflow-y-auto p-4 sm:p-6"
          }
        >
          {section === "dashboard" && isAdmin && (
            <AdminDashboardView
              onOpenTicket={(ticketId) => {
                setFocusedTicketId(ticketId);
                setSection("tickets");
              }}
              onOpenInternalRequest={(reqId) => {
                setFocusedInternalId(reqId);
                setSection("internal");
              }}
              onNavigate={(target) => setSection(target)}
              onNotify={notify}
            />
          )}
          {section === "tickets" && !isDeptStaff && (
            <TicketsView
              projects={projects}
              agents={agents}
              departments={departments}
              license={licenseData?.license ?? null}
              fileConfig={fileConfig}
              initialTicketId={focusedTicketId}
              onNotify={notify}
              onRefreshSecurity={loadWorkspace}
              onOpenLicense={() => setSection("license")}
              onOpenInternalRequest={(reqId) => {
                setFocusedInternalId(reqId);
                setSection("internal");
              }}
            />
          )}
          {section === "internal" && (
            <InternalDeskView
              currentUser={user}
              agents={agents}
              departments={departments}
              license={licenseData?.license ?? null}
              fileConfig={fileConfig}
              initialRequestId={focusedInternalId}
              onRefreshWorkspace={loadWorkspace}
              onNotify={notify}
            />
          )}
          {section === "files" && (
            <FilesView
              config={fileConfig}
              safeCatalog={safeExtensions}
              bannedIps={bannedIps}
              onRefresh={loadWorkspace}
              onNotify={notify}
            />
          )}
          {section === "projects" && (
            <ProjectsView
              projects={projects}
              license={licenseData?.license ?? null}
              onRefresh={loadWorkspace}
              onNotify={notify}
              onOpenLicense={() => setSection("license")}
            />
          )}
          {section === "team" && (
            <TeamView
              currentUser={user}
              agents={agents}
              cannedResponses={canned}
              license={licenseData?.license ?? null}
              onRefresh={loadWorkspace}
              onNotify={notify}
            />
          )}
          {section === "webhooks" && (
            <WebhooksView
              projects={projects}
              webhooks={webhooks}
              license={licenseData?.license ?? null}
              onRefresh={loadWorkspace}
              onNotify={notify}
            />
          )}
          {section === "license" && (
            <LicenseView
              data={licenseData}
              onRefresh={loadWorkspace}
              onNotify={notify}
            />
          )}
        </main>

        <AppFooter />
      </div>

      {/* Monochrome Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded border border-zinc-950 bg-zinc-950 px-4 py-2.5 text-xs font-medium text-white shadow-lg">
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-zinc-400 hover:text-white"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
        </div>
      )}
    </div>
  );
}
