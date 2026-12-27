"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  ArrowLeft,
  ArrowUpRight,
  Ban,
  Bot,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Eye,
  FileText,
  Globe,
  Inbox,
  Keyboard,
  Link2,
  Lock,
  Maximize2,
  MessageSquare,
  Monitor,
  Paperclip,
  Radio,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Send,
  ShieldCheck,
  UserCheck,
  X,
} from "lucide-react";
import {
  API_URL,
  apiFetch,
  getAgentAttachmentUrl,
  getStoredToken,
  uploadAgentFile,
  type ArchiveMetaDto,
  type AttachmentDto,
  type AuthUser,
  type CannedResponseDto,
  type DepartmentDto,
  type FileSharingConfigDto,
  type InternalRequestListItemDto,
  type LicenseStateDto,
  type ProjectDto,
  type TicketDetailDto,
  type TicketListItemDto,
  type TicketMessageDto,
  type WelcomeMessageConfigDto,
} from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { PriorityBadge, StatusBadge } from "./badges";
import { FileInspectorModal } from "./file-inspector-modal";
import { MonoSelect } from "./mono-select";

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function isImageExt(ext: string): boolean {
  return ["png", "jpg", "jpeg", "webp", "gif"].includes(ext.toLowerCase());
}

interface TicketsViewProps {
  projects: ProjectDto[];
  agents: AuthUser[];
  departments: DepartmentDto[];
  license: LicenseStateDto | null;
  fileConfig: FileSharingConfigDto | null;
  initialTicketId?: string | null;
  onNotify: (message: string) => void;
  onRefreshSecurity?: () => Promise<void>;
  onOpenLicense: () => void;
  onOpenInternalRequest: (requestId: string) => void;
}

interface TicketStats {
  total: number;
  active: number;
  archived: number;
  open: number;
  in_progress: number;
  waiting_customer: number;
  resolved: number;
  closed: number;
  urgent: number;
  archiveStats?: {
    archivedCount: number;
    totalOriginalBytes: number;
    totalCompressedBytes: number;
    savedPercent: number;
  };
}

interface LiveTypingDraft {
  key: string;
  sessionId: string;
  projectId: string;
  projectName: string;
  ticketId: string | null;
  customerEmail: string | null;
  customerName: string | null;
  subject: string | null;
  draftText: string;
  updatedAt: number;
}

export function TicketsView({
  projects,
  agents,
  departments,
  license,
  fileConfig,
  initialTicketId,
  onNotify,
  onRefreshSecurity,
  onOpenLicense,
  onOpenInternalRequest,
}: TicketsViewProps) {
  const { locale, t } = useI18n();
  const dateLocale = locale === "tr" ? "tr-TR" : "en-US";
  const hasLivePreview =
    license?.features.includes("live_typing_preview") ?? false;
  const canAgentUpload =
    Boolean(fileConfig?.enabled) && Boolean(fileConfig?.allowAgentUploads);

  const [tickets, setTickets] = useState<TicketListItemDto[]>([]);
  const [stats, setStats] = useState<TicketStats | null>(null);
  const [canned, setCanned] = useState<CannedResponseDto[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialTicketId ?? null
  );
  const [detail, setDetail] = useState<TicketDetailDto | null>(null);
  const [thread, setThread] = useState<TicketMessageDto[]>([]);
  const [detailArchive, setDetailArchive] = useState<ArchiveMetaDto | null>(
    null
  );

  const [liveDrafts, setLiveDrafts] = useState<Record<string, LiveTypingDraft>>(
    {}
  );
  const [streamConnected, setStreamConnected] = useState(false);

  const [queueView, setQueueView] = useState<"active" | "archived">("active");
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [projectFilter, setProjectFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [copiedCode, setCopiedCode] = useState(false);
  const [loading, setLoading] = useState(true);

  const [replyBody, setReplyBody] = useState("");
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [sending, setSending] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<AttachmentDto[]>([]);
  const [uploading, setUploading] = useState(false);
  const [inspectingFile, setInspectingFile] = useState<AttachmentDto | null>(
    null
  );
  const [consultations, setConsultations] = useState<
    InternalRequestListItemDto[]
  >([]);
  const [showAskDept, setShowAskDept] = useState(false);
  const [askDeptId, setAskDeptId] = useState("");
  const [askBody, setAskBody] = useState("");
  const [sendingAsk, setSendingAsk] = useState(false);
  const [togglingBan, setTogglingBan] = useState(false);
  const [showWelcomeModal, setShowWelcomeModal] = useState(false);
  const [welcomeConfig, setWelcomeConfig] = useState<WelcomeMessageConfigDto>({
    enabled: true,
    botName: "A-Destek Bot",
    messageTr:
      "Merhaba, destek hattımıza hoş geldiniz. Talebiniz alınmıştır; en kısa sürede bir destek temsilcimiz sizinle ilgilenecektir.",
    messageEn:
      "Hello and welcome to support. Your request has been received; a support specialist will assist you shortly.",
  });
  const [savingWelcome, setSavingWelcome] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const threadScrollRef = useRef<HTMLDivElement | null>(null);
  const replyTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const selectedIdRef = useRef<string | null>(null);
  selectedIdRef.current = selectedId;
  const lastAgentTypingSentRef = useRef<number>(0);
  const agentTypingIdleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  const sendAgentTyping = useCallback(
    (ticketId: string, isTyping: boolean) => {
      if (agentTypingIdleTimerRef.current) {
        clearTimeout(agentTypingIdleTimerRef.current);
        agentTypingIdleTimerRef.current = null;
      }

      const now = Date.now();
      if (isTyping) {
        if (now - lastAgentTypingSentRef.current >= 1200) {
          lastAgentTypingSentRef.current = now;
          void apiFetch(`/v1/tickets/${ticketId}/typing`, {
            method: "POST",
            body: JSON.stringify({ isTyping: true }),
          }).catch(() => {});
        }
        agentTypingIdleTimerRef.current = setTimeout(() => {
          lastAgentTypingSentRef.current = 0;
          void apiFetch(`/v1/tickets/${ticketId}/typing`, {
            method: "POST",
            body: JSON.stringify({ isTyping: false }),
          }).catch(() => {});
        }, 3500);
      } else {
        lastAgentTypingSentRef.current = 0;
        void apiFetch(`/v1/tickets/${ticketId}/typing`, {
          method: "POST",
          body: JSON.stringify({ isTyping: false }),
        }).catch(() => {});
      }
    },
    []
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 120);
    return () => clearTimeout(timer);
  }, [search]);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      qs.set("view", queueView);
      if (statusFilter !== "all") qs.set("status", statusFilter);
      if (priorityFilter !== "all") qs.set("priority", priorityFilter);
      if (projectFilter !== "all") qs.set("projectId", projectFilter);
      if (debouncedSearch) qs.set("search", debouncedSearch);

      const [ticketsRes, statsRes, cannedRes] = await Promise.all([
        apiFetch<{ tickets: TicketListItemDto[] }>(`/v1/tickets?${qs.toString()}`),
        apiFetch<{ stats: TicketStats }>("/v1/tickets/stats"),
        apiFetch<{ cannedResponses: CannedResponseDto[] }>("/v1/canned-responses"),
      ]);
      setTickets(ticketsRes.tickets);
      setStats(statsRes.stats);
      setCanned(cannedRes.cannedResponses);

      // If agent searched an exact Ticket ID, immediately open that ticket
      if (debouncedSearch) {
        const normalized = debouncedSearch.toUpperCase();
        const exact = ticketsRes.tickets.find(
          (item) => item.publicCode?.toUpperCase() === normalized
        );
        if (exact) {
          setSelectedId(exact.id);
        } else if (
          ticketsRes.tickets.length === 1 &&
          normalized.startsWith("TK-")
        ) {
          setSelectedId(ticketsRes.tickets[0].id);
        }
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to load tickets.");
    } finally {
      setLoading(false);
    }
  }, [
    queueView,
    statusFilter,
    priorityFilter,
    projectFilter,
    debouncedSearch,
    onNotify,
  ]);

  const loadDetail = useCallback(
    async (id: string) => {
      try {
        const [res, consultRes] = await Promise.all([
          apiFetch<{
            ticket: TicketDetailDto;
            messages: TicketMessageDto[];
            archive?: ArchiveMetaDto | null;
          }>(`/v1/tickets/${id}`),
          apiFetch<{ requests: InternalRequestListItemDto[] }>(
            `/v1/internal-requests?linkedTicketId=${encodeURIComponent(id)}`
          ),
        ]);
        setDetail(res.ticket);
        setThread(res.messages);
        setDetailArchive(res.archive ?? null);
        setConsultations(consultRes.requests);
      } catch (err) {
        onNotify(err instanceof Error ? err.message : "Failed to load ticket.");
      }
    },
    [onNotify]
  );

  useEffect(() => {
    if (initialTicketId) {
      setSelectedId(initialTicketId);
    }
  }, [initialTicketId]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  useEffect(() => {
    void apiFetch<{ config: WelcomeMessageConfigDto }>(
      "/v1/settings/welcome-message"
    )
      .then((res) => setWelcomeConfig(res.config))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (selectedId) {
      void loadDetail(selectedId);
    } else {
      setDetail(null);
      setThread([]);
      setConsultations([]);
      setShowAskDept(false);
    }
  }, [selectedId, loadDetail]);

  // Real-time SSE connection for customer live keystroke previews & ticket events
  useEffect(() => {
    const token = getStoredToken();
    if (!token) return;

    const es = new EventSource(
      `${API_URL}/v1/live/stream?token=${encodeURIComponent(token)}`
    );

    es.onopen = () => setStreamConnected(true);
    es.onerror = () => setStreamConnected(false);

    es.onmessage = (ev) => {
      try {
        const payload = JSON.parse(ev.data) as
          | { type: "snapshot"; drafts: LiveTypingDraft[] }
          | { type: "draft_update"; draft: LiveTypingDraft }
          | { type: "draft_remove"; key: string }
          | { type: "ticket_event"; ticketId: string }
          | {
              type: "internal_event";
              requestId: string;
              linkedTicketId: string | null;
            };

        if (payload.type === "snapshot") {
          const map: Record<string, LiveTypingDraft> = {};
          for (const d of payload.drafts) {
            map[d.key] = d;
          }
          setLiveDrafts(map);
        } else if (payload.type === "draft_update") {
          setLiveDrafts((prev) => ({
            ...prev,
            [payload.draft.key]: payload.draft,
          }));
        } else if (payload.type === "draft_remove") {
          setLiveDrafts((prev) => {
            if (!(payload.key in prev)) return prev;
            const next = { ...prev };
            delete next[payload.key];
            return next;
          });
        } else if (payload.type === "ticket_event") {
          void loadList();
          if (selectedIdRef.current === payload.ticketId) {
            void loadDetail(payload.ticketId);
          }
        } else if (
          payload.type === "internal_event" &&
          payload.linkedTicketId &&
          selectedIdRef.current === payload.linkedTicketId
        ) {
          void loadDetail(payload.linkedTicketId);
        }
      } catch {
        // ignore malformed stream frame
      }
    };

    return () => {
      es.close();
      setStreamConnected(false);
    };
  }, [loadList, loadDetail]);

  const draftList = useMemo(
    () => (hasLivePreview ? Object.values(liveDrafts) : []),
    [hasLivePreview, liveDrafts]
  );

  const newTicketDrafts = useMemo(
    () => draftList.filter((d) => d.ticketId === null),
    [draftList]
  );

  const typingByTicketId = useMemo(() => {
    const map = new Map<string, LiveTypingDraft>();
    for (const d of draftList) {
      if (d.ticketId) {
        map.set(d.ticketId, d);
      }
    }
    return map;
  }, [draftList]);

  const activeThreadLiveDraft = detail
    ? typingByTicketId.get(detail.id) ?? null
    : null;

  // Auto-scroll conversation pane to bottom whenever a ticket opens or new messages arrive
  useEffect(() => {
    const el = threadScrollRef.current;
    if (!el) return;
    requestAnimationFrame(() => {
      el.scrollTop = el.scrollHeight;
    });
  }, [detail?.id, thread.length, activeThreadLiveDraft?.draftText]);

  // Auto-focus reply textarea when opening an active ticket
  useEffect(() => {
    if (!detail) return;
    if (detail.status === "resolved" || detail.status === "closed") return;
    requestAnimationFrame(() => {
      replyTextareaRef.current?.focus({ preventScroll: true });
    });
  }, [detail?.id, detail?.status]);

  async function handleUpdateField(
    patch: Partial<{
      status: string;
      priority: string;
      assigneeId: string | null;
    }>
  ) {
    if (!detail) return;
    const closingNow =
      patch.status === "resolved" || patch.status === "closed";
    const reopeningNow =
      (detail.status === "resolved" || detail.status === "closed") &&
      (patch.status === "open" ||
        patch.status === "in_progress" ||
        patch.status === "waiting_customer");

    try {
      await apiFetch(`/v1/tickets/${detail.id}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      if (closingNow && queueView === "active") {
        setSelectedId(null);
        await loadList();
        onNotify(t.tickets.toastArchived);
      } else if (reopeningNow && queueView === "archived") {
        setSelectedId(null);
        await loadList();
        onNotify(t.tickets.toastReopened);
      } else {
        await Promise.all([loadDetail(detail.id), loadList()]);
        onNotify(
          closingNow
            ? t.tickets.toastArchived
            : reopeningNow
              ? t.tickets.toastReopened
              : t.tickets.toastUpdated
        );
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Update failed.");
    }
  }

  async function handleSaveWelcome(e: React.FormEvent) {
    e.preventDefault();
    setSavingWelcome(true);
    try {
      const res = await apiFetch<{ config: WelcomeMessageConfigDto }>(
        "/v1/settings/welcome-message",
        {
          method: "PUT",
          body: JSON.stringify(welcomeConfig),
        }
      );
      setWelcomeConfig(res.config);
      setShowWelcomeModal(false);
      onNotify(t.tickets.toastWelcomeSaved);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : "Failed to save welcome message."
      );
    } finally {
      setSavingWelcome(false);
    }
  }

  async function handleToggleIpBan() {
    if (!detail?.ipAddress) return;
    setTogglingBan(true);
    try {
      if (detail.isIpBanned) {
        await apiFetch(
          `/v1/security/banned-ips/${encodeURIComponent(detail.ipAddress)}`,
          { method: "DELETE" }
        );
        onNotify(t.tickets.toastIpUnbanned);
      } else {
        await apiFetch("/v1/security/banned-ips", {
          method: "POST",
          body: JSON.stringify({
            ipAddress: detail.ipAddress,
            reason: `Ticket ${detail.publicCode} — ${detail.subject}`,
          }),
        });
        onNotify(t.tickets.toastIpBanned);
      }
      await loadDetail(detail.id);
      if (onRefreshSecurity) {
        await onRefreshSecurity();
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "IP ban update failed.");
    } finally {
      setTogglingBan(false);
    }
  }

  async function handleAskDepartment(e: React.FormEvent) {
    e.preventDefault();
    if (!detail || !askDeptId || !askBody.trim()) return;
    setSendingAsk(true);
    try {
      await apiFetch("/v1/internal-requests", {
        method: "POST",
        body: JSON.stringify({
          departmentId: askDeptId,
          linkedTicketId: detail.id,
          subject: `${detail.publicCode} — ${detail.subject}`,
          body: askBody.trim(),
          priority: detail.priority,
        }),
      });
      setAskBody("");
      setShowAskDept(false);
      await loadDetail(detail.id);
      onNotify(t.tickets.consultationSent);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : "Failed to send consultation."
      );
    } finally {
      setSendingAsk(false);
    }
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    try {
      const uploaded = await uploadAgentFile(file);
      setPendingFiles((prev) => [...prev, uploaded]);
      onNotify(t.tickets.fileAttached);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function handleSendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!detail || (!replyBody.trim() && pendingFiles.length === 0)) return;
    setSending(true);
    sendAgentTyping(detail.id, false);
    try {
      await apiFetch(`/v1/tickets/${detail.id}/messages`, {
        method: "POST",
        body: JSON.stringify({
          body: replyBody.trim(),
          isInternalNote,
          attachmentIds: pendingFiles.map((f) => f.id),
        }),
      });
      setReplyBody("");
      setPendingFiles([]);
      setIsInternalNote(false);
      await Promise.all([loadDetail(detail.id), loadList()]);
      onNotify(isInternalNote ? t.tickets.toastNoteSaved : t.tickets.toastReplySent);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to send reply.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      {/* KPI Strip (desktop xl+ only so compact/split screens maximize scroll space) */}
      <div className="hidden shrink-0 grid-cols-5 gap-2.5 xl:grid">
        {[
          { label: t.tickets.kpiTotal, value: stats?.total ?? 0 },
          { label: t.tickets.kpiOpen, value: stats?.open ?? 0 },
          { label: t.tickets.kpiInProgress, value: stats?.in_progress ?? 0 },
          { label: t.tickets.kpiWaiting, value: stats?.waiting_customer ?? 0 },
          { label: t.tickets.kpiUrgent, value: stats?.urgent ?? 0 },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="border border-zinc-200 bg-white px-3.5 py-2"
          >
            <div className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">
              {kpi.label}
            </div>
            <div className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-zinc-950">
              {kpi.value}
            </div>
          </div>
        ))}
      </div>

      {/* Live New-Ticket Composing Drafts (Real-time Customer Keystroke Preview) */}
      {newTicketDrafts.length > 0 && (
        <div className="border border-dashed border-zinc-900 bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-950">
              <Keyboard className="h-4 w-4 animate-pulse" strokeWidth={1.75} />
              {t.tickets.liveComposingTitle} ({newTicketDrafts.length})
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {newTicketDrafts.map((draft) => (
              <div
                key={draft.key}
                className="rounded border border-zinc-200 bg-zinc-50 p-3.5"
              >
                <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-zinc-500">
                  <span>
                    {draft.customerName ||
                      draft.customerEmail ||
                      t.tickets.liveAnonymous}
                    {draft.customerName && draft.customerEmail
                      ? ` (${draft.customerEmail})`
                      : ""}
                  </span>
                  <span>{draft.projectName}</span>
                </div>
                <div className="mt-1.5 text-xs font-semibold text-zinc-950">
                  {draft.subject || t.tickets.liveNoSubject}
                </div>
                {draft.draftText && (
                  <p className="mt-1.5 whitespace-pre-wrap rounded border border-zinc-200 bg-white p-2.5 font-mono text-xs leading-relaxed text-zinc-800">
                    {draft.draftText}
                    <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-zinc-950 align-middle" />
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Queue Mode Tabs (Active vs Resolved/Archived) */}
      <div
        className={`${
          selectedId ? "hidden lg:flex" : "flex"
        } shrink-0 flex-wrap items-center justify-between gap-2 border border-zinc-200 bg-white px-3 py-2`}
      >
        <div className="inline-flex rounded border border-zinc-200 bg-zinc-50 p-0.5 text-xs">
          <button
            type="button"
            onClick={() => {
              setQueueView("active");
              setStatusFilter("all");
              setSelectedId(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-medium transition-colors ${
              queueView === "active"
                ? "bg-zinc-950 text-white"
                : "text-zinc-600 hover:text-zinc-950"
            }`}
          >
            <Inbox className="h-3.5 w-3.5" strokeWidth={1.75} />
            {t.tickets.tabActive} ({stats?.active ?? 0})
          </button>
          <button
            type="button"
            onClick={() => {
              setQueueView("archived");
              setStatusFilter("all");
              setSelectedId(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-medium transition-colors ${
              queueView === "archived"
                ? "bg-zinc-950 text-white"
                : "text-zinc-600 hover:text-zinc-950"
            }`}
          >
            <Archive className="h-3.5 w-3.5" strokeWidth={1.75} />
            {t.tickets.tabArchived} ({stats?.archived ?? 0})
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowWelcomeModal(true)}
          className="inline-flex items-center gap-1.5 rounded border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-900 transition-colors hover:border-zinc-950"
        >
          <Bot className="h-3.5 w-3.5" strokeWidth={1.75} />
          <span>{t.tickets.welcomeBotBtn}</span>
          <span
            className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
              welcomeConfig.enabled
                ? "bg-zinc-950 text-white"
                : "bg-zinc-100 text-zinc-500"
            }`}
          >
            {welcomeConfig.enabled ? t.common.enabled : t.common.disabled}
          </span>
        </button>
      </div>

      {/* Filter Toolbar */}
      <div
        className={`${
          selectedId ? "hidden lg:flex" : "flex"
        } shrink-0 flex-wrap items-center gap-2 border border-zinc-200 bg-white p-2.5`}
      >
        <div className="relative min-w-[220px] flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-400"
            strokeWidth={1.75}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.tickets.searchPlaceholder}
            className="h-8 w-full rounded border border-zinc-200 bg-zinc-50 pl-9 pr-8 text-xs text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:bg-white focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-2 top-2 rounded p-0.5 text-zinc-400 hover:text-zinc-950"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          )}
        </div>

        <MonoSelect
          value={statusFilter}
          onChange={setStatusFilter}
          options={
            queueView === "active"
              ? [
                  { value: "all", label: t.tickets.allStatuses },
                  { value: "open", label: t.status.open },
                  { value: "in_progress", label: t.status.in_progress },
                  {
                    value: "waiting_customer",
                    label: t.status.waiting_customer,
                  },
                ]
              : [
                  { value: "all", label: t.tickets.allStatuses },
                  { value: "resolved", label: t.status.resolved },
                  { value: "closed", label: t.status.closed },
                ]
          }
        />

        <MonoSelect
          value={priorityFilter}
          onChange={setPriorityFilter}
          options={[
            { value: "all", label: t.tickets.allPriorities },
            { value: "urgent", label: t.priority.urgent },
            { value: "high", label: t.priority.high },
            { value: "normal", label: t.priority.normal },
            { value: "low", label: t.priority.low },
          ]}
        />

        <MonoSelect
          value={projectFilter}
          onChange={setProjectFilter}
          options={[
            { value: "all", label: t.tickets.allProjects },
            ...projects.map((p) => ({ value: p.id, label: p.name })),
          ]}
        />

        {hasLivePreview ? (
          <span
            className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1.5 font-mono text-[11px] ${
              streamConnected
                ? "border-zinc-950 bg-zinc-950 text-white"
                : "border-zinc-200 bg-zinc-50 text-zinc-500"
            }`}
          >
            <Radio
              className={`h-3 w-3 ${streamConnected ? "animate-pulse" : ""}`}
              strokeWidth={1.75}
            />
            {streamConnected ? t.tickets.liveConnected : t.tickets.liveOffline}
          </span>
        ) : (
          <button
            type="button"
            onClick={onOpenLicense}
            className="inline-flex items-center gap-1.5 rounded border border-dashed border-zinc-300 bg-zinc-50 px-2.5 py-1.5 font-mono text-[11px] text-zinc-600 transition-colors hover:border-zinc-950 hover:text-zinc-950"
          >
            <Lock className="h-3 w-3" strokeWidth={1.75} />
            {t.tickets.livePreviewLocked}
          </button>
        )}

        <button
          type="button"
          onClick={() => void loadList()}
          className="inline-flex items-center gap-1.5 rounded border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:border-zinc-400 hover:text-zinc-950"
        >
          <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
          {t.common.refresh}
        </button>
      </div>

      {/* Main Split View (Master-Detail on < lg so each pane scrolls independently) */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Left List */}
        <div
          className={`${
            selectedId ? "hidden lg:flex" : "flex"
          } min-h-0 flex-col overflow-hidden border border-zinc-200 bg-white lg:col-span-5`}
        >
          <div className="flex shrink-0 items-center justify-between border-b border-zinc-200 px-4 py-2 text-xs font-medium uppercase tracking-wider text-zinc-500">
            <span>
              {t.tickets.queue} ({tickets.length})
            </span>
            <span>{t.tickets.updated}</span>
          </div>

          <div className="min-h-0 flex-1 divide-y divide-zinc-100 overflow-y-auto">
            {loading ? (
              <div className="p-8 text-center text-xs text-zinc-400">
                {t.tickets.loadingQueue}
              </div>
            ) : tickets.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 p-12 text-center">
                <Inbox className="h-7 w-7 text-zinc-300" strokeWidth={1.5} />
                <p className="text-sm font-medium text-zinc-700">
                  {t.tickets.emptyTitle}
                </p>
                <p className="text-xs text-zinc-400">{t.tickets.emptyDesc}</p>
              </div>
            ) : (
              tickets.map((item) => {
                const active = selectedId === item.id;
                const liveDraft = typingByTicketId.get(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={`w-full px-4 py-3.5 text-left transition-colors ${
                      active
                        ? "border-l-2 border-l-zinc-950 bg-zinc-100/80"
                        : "hover:bg-zinc-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-medium text-zinc-600">
                        <span className="font-semibold text-zinc-900">
                          {item.publicCode}
                        </span>{" "}
                        · {item.project.name}
                      </span>
                      {liveDraft ? (
                        <span className="inline-flex items-center gap-1 rounded border border-zinc-950 bg-zinc-950 px-1.5 py-0.5 font-mono text-[10px] font-medium text-white">
                          <Keyboard
                            className="h-2.5 w-2.5 animate-pulse"
                            strokeWidth={1.75}
                          />
                          {t.tickets.liveTypingBadge}
                        </span>
                      ) : (
                        <span className="font-mono text-[11px] text-zinc-400">
                          {new Date(item.updatedAt).toLocaleDateString(
                            dateLocale
                          )}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 truncate text-sm font-medium text-zinc-950">
                      {item.subject}
                    </div>
                    {liveDraft && (
                      <div className="mt-1.5 truncate rounded border border-dashed border-zinc-400 bg-zinc-50 px-2 py-1 font-mono text-[11px] text-zinc-700">
                        {liveDraft.draftText}
                      </div>
                    )}
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs text-zinc-500">
                        <span className="max-w-[160px] truncate">
                          {item.customer.name || item.customer.email}
                        </span>
                        {item.customer.verified && (
                          <ShieldCheck
                            className="h-3.5 w-3.5 text-zinc-900"
                            strokeWidth={1.75}
                          />
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        {item.closedReason === "timeout" && (
                          <span className="inline-flex items-center gap-1 rounded border border-zinc-300 bg-zinc-50 px-1.5 py-0.5 font-mono text-[10px] text-zinc-600">
                            <Clock className="h-2.5 w-2.5" strokeWidth={1.75} />
                            {t.tickets.timedOutBadge}
                          </span>
                        )}
                        <PriorityBadge priority={item.priority} />
                        <StatusBadge status={item.status} />
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Detail Thread */}
        <div
          className={`${
            selectedId ? "flex" : "hidden lg:flex"
          } min-h-0 flex-col overflow-hidden border border-zinc-200 bg-white lg:col-span-7`}
        >
          {!detail ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 p-12 text-center">
              <MessageSquare
                className="h-8 w-8 text-zinc-300"
                strokeWidth={1.5}
              />
              <p className="text-sm font-medium text-zinc-700">
                {t.tickets.selectTitle}
              </p>
              <p className="text-xs text-zinc-400">{t.tickets.selectDesc}</p>
            </div>
          ) : (
            <>
              <div className="max-h-[45%] shrink-0 overflow-y-auto border-b border-zinc-200 p-3 sm:p-3.5">
                <div className="mb-2 lg:hidden">
                  <button
                    type="button"
                    onClick={() => setSelectedId(null)}
                    className="inline-flex items-center gap-1.5 rounded border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-800 hover:border-zinc-950 hover:text-zinc-950"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
                    {t.tickets.backToQueue}
                  </button>
                </div>

                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 font-mono text-xs text-zinc-500">
                      <span className="font-semibold text-zinc-950">
                        {detail.publicCode}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard
                            ?.writeText(detail.publicCode)
                            .catch(() => {});
                          setCopiedCode(true);
                          onNotify(t.common.copied);
                          setTimeout(() => setCopiedCode(false), 1800);
                        }}
                        className="inline-flex items-center gap-1 rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-[10px] text-zinc-600 hover:border-zinc-950 hover:text-zinc-950"
                        title={t.common.copy}
                      >
                        {copiedCode ? (
                          <Check className="h-3 w-3" strokeWidth={2} />
                        ) : (
                          <Copy className="h-3 w-3" strokeWidth={1.75} />
                        )}
                      </button>
                      <span>/</span>
                      <span>{detail.project.name}</span>
                    </div>
                    <h2 className="mt-1 text-base font-semibold tracking-tight text-zinc-950">
                      {detail.subject}
                    </h2>
                    <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-zinc-500">
                      <span>
                        {detail.customer.name || t.tickets.customerFallback} (
                        {detail.customer.email})
                      </span>
                      {detail.customer.verified && (
                        <span className="inline-flex items-center gap-1 rounded border border-zinc-300 bg-zinc-50 px-1.5 py-0.5 text-[11px] font-medium text-zinc-800">
                          <ShieldCheck className="h-3 w-3" strokeWidth={1.75} />
                          {t.tickets.hmacVerified}
                        </span>
                      )}
                      {detail.customer.externalId && (
                        <span className="font-mono text-[11px] text-zinc-400">
                          UID: {detail.customer.externalId}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <MonoSelect
                      value={detail.status}
                      onChange={(val) => void handleUpdateField({ status: val })}
                      align="right"
                      options={[
                        { value: "open", label: t.status.open },
                        { value: "in_progress", label: t.status.in_progress },
                        {
                          value: "waiting_customer",
                          label: t.status.waiting_customer,
                        },
                        { value: "resolved", label: t.status.resolved },
                        { value: "closed", label: t.status.closed },
                      ]}
                    />

                    <MonoSelect
                      value={detail.priority}
                      onChange={(val) =>
                        void handleUpdateField({ priority: val })
                      }
                      align="right"
                      options={[
                        { value: "low", label: t.priority.low },
                        { value: "normal", label: t.priority.normal },
                        { value: "high", label: t.priority.high },
                        { value: "urgent", label: t.priority.urgent },
                      ]}
                    />

                    <MonoSelect
                      value={detail.assignee?.id ?? ""}
                      onChange={(val) =>
                        void handleUpdateField({ assigneeId: val || null })
                      }
                      align="right"
                      icon={<UserCheck className="h-3.5 w-3.5" strokeWidth={1.75} />}
                      options={[
                        { value: "", label: t.tickets.unassigned },
                        ...agents
                          .filter((a) => a.role !== "department_staff")
                          .map((a) => ({ value: a.id, label: a.name })),
                      ]}
                    />

                    {detail.status === "resolved" || detail.status === "closed" ? (
                      <button
                        type="button"
                        onClick={() =>
                          void handleUpdateField({ status: "open" })
                        }
                        className="inline-flex h-8 items-center gap-1.5 rounded border border-zinc-950 bg-zinc-950 px-2.5 text-xs font-medium text-white hover:bg-zinc-800"
                      >
                        <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
                        {t.tickets.actionReopen}
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            void handleUpdateField({ status: "resolved" })
                          }
                          className="inline-flex h-8 items-center gap-1.5 rounded border border-zinc-300 bg-white px-2.5 text-xs font-medium text-zinc-900 hover:border-zinc-950"
                        >
                          <CheckCircle2
                            className="h-3.5 w-3.5"
                            strokeWidth={1.75}
                          />
                          {t.tickets.actionResolve}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleUpdateField({ status: "closed" })
                          }
                          className="inline-flex h-8 items-center gap-1.5 rounded border border-zinc-950 bg-zinc-950 px-2.5 text-xs font-medium text-white hover:bg-zinc-800"
                        >
                          <Archive className="h-3.5 w-3.5" strokeWidth={1.75} />
                          {t.tickets.actionClose}
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        if (!askDeptId && departments[0]?.id) {
                          setAskDeptId(departments[0].id);
                        }
                        setShowAskDept((prev) => !prev);
                      }}
                      className={`inline-flex h-8 items-center gap-1.5 rounded border px-2.5 text-xs font-medium transition-colors ${
                        showAskDept
                          ? "border-zinc-950 bg-zinc-950 text-white"
                          : "border-zinc-300 bg-white text-zinc-900 hover:border-zinc-950"
                      }`}
                    >
                      <Building2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                      {t.tickets.askDepartment}
                    </button>
                  </div>
                </div>

                {/* Client Telemetry & IP Ban Bar */}
                {(detail.ipAddress || detail.clientInfo) && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded border border-zinc-200 bg-zinc-50 px-3 py-2 text-[11px] text-zinc-600">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      {detail.ipAddress && (
                        <span className="inline-flex items-center gap-1.5 font-mono font-medium text-zinc-900">
                          <Globe
                            className="h-3.5 w-3.5 text-zinc-500"
                            strokeWidth={1.75}
                          />
                          {t.tickets.clientIp}: {detail.ipAddress}
                          {detail.isIpBanned && (
                            <span className="ml-1 inline-flex items-center gap-1 rounded bg-zinc-950 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                              <Ban className="h-2.5 w-2.5" strokeWidth={1.75} />
                              {t.tickets.ipBannedBadge}
                            </span>
                          )}
                        </span>
                      )}

                      {(detail.clientInfo?.browser || detail.clientInfo?.os) && (
                        <span className="inline-flex items-center gap-1 font-mono">
                          <Monitor
                            className="h-3.5 w-3.5 text-zinc-400"
                            strokeWidth={1.75}
                          />
                          {[detail.clientInfo.browser, detail.clientInfo.os]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      )}

                      {detail.clientInfo?.screen && (
                        <span className="font-mono text-zinc-500">
                          {detail.clientInfo.screen}
                        </span>
                      )}

                      {detail.clientInfo?.acceptLanguage && (
                        <span className="font-mono uppercase text-zinc-500">
                          {detail.clientInfo.acceptLanguage}
                        </span>
                      )}

                      {detail.clientInfo?.timezone && (
                        <span className="font-mono text-zinc-500">
                          {detail.clientInfo.timezone}
                        </span>
                      )}

                      {detail.clientInfo?.pageUrl &&
                        /^https?:\/\//i.test(detail.clientInfo.pageUrl) && (
                          <a
                            href={detail.clientInfo.pageUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex max-w-[220px] items-center gap-1 truncate font-mono text-zinc-700 underline-offset-2 hover:text-zinc-950 hover:underline"
                            title={detail.clientInfo.pageUrl}
                          >
                            <Link2
                              className="h-3 w-3 shrink-0"
                              strokeWidth={1.75}
                            />
                            <span className="truncate">
                              {detail.clientInfo.pageUrl}
                            </span>
                          </a>
                        )}
                    </div>

                    {detail.ipAddress && (
                      <button
                        type="button"
                        disabled={togglingBan}
                        onClick={() => void handleToggleIpBan()}
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded border px-2.5 py-1 text-[11px] font-medium transition-colors disabled:opacity-50 ${
                          detail.isIpBanned
                            ? "border-zinc-300 bg-white text-zinc-800 hover:border-zinc-950 hover:text-zinc-950"
                            : "border-zinc-950 bg-zinc-950 text-white hover:bg-zinc-800"
                        }`}
                      >
                        {detail.isIpBanned ? (
                          <>
                            <ShieldCheck
                              className="h-3 w-3"
                              strokeWidth={1.75}
                            />
                            {t.tickets.unbanIp}
                          </>
                        ) : (
                          <>
                            <Ban className="h-3 w-3" strokeWidth={1.75} />
                            {t.tickets.banIp}
                          </>
                        )}
                      </button>
                    )}
                  </div>
                )}

                {/* Clean Archived / Closed Notice Banner */}
                {(detailArchive ||
                  detail.status === "resolved" ||
                  detail.status === "closed") && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded border border-zinc-300 bg-zinc-50 px-3.5 py-2 text-xs">
                    <div className="flex items-start gap-2">
                      <Archive
                        className="mt-0.5 h-4 w-4 shrink-0 text-zinc-900"
                        strokeWidth={1.75}
                      />
                      <div>
                        <div className="font-semibold text-zinc-950">
                          {t.tickets.archivedBannerTitle}
                        </div>
                        <p className="mt-0.5 text-[11px] text-zinc-500">
                          {t.tickets.archivedBannerSub}
                        </p>
                      </div>
                    </div>
                    {detail.closedReason === "timeout" && (
                      <span className="inline-flex items-center gap-1 rounded border border-zinc-950 bg-zinc-950 px-2 py-0.5 font-mono text-[10px] font-medium text-white">
                        <Clock className="h-3 w-3" strokeWidth={1.75} />
                        {t.tickets.timedOutBadge}
                      </span>
                    )}
                  </div>
                )}

                {/* Inline Ask Department Box (Strictly Internal — Hidden from Customer) */}
                {showAskDept && (
                  <form
                    onSubmit={handleAskDepartment}
                    className="mt-3 space-y-2.5 rounded border border-dashed border-zinc-900 bg-zinc-50 p-3.5"
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-zinc-950">
                      <span className="inline-flex items-center gap-1.5">
                        <Lock className="h-3.5 w-3.5" strokeWidth={1.75} />
                        {t.tickets.askDepartmentTitle}
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowAskDept(false)}
                        className="text-zinc-500 hover:text-zinc-950"
                      >
                        <X className="h-3.5 w-3.5" strokeWidth={1.75} />
                      </button>
                    </div>
                    {departments.length === 0 ? (
                      <p className="text-xs text-zinc-500">
                        {t.tickets.noDepartmentsYet}
                      </p>
                    ) : (
                      <>
                        <MonoSelect
                          value={askDeptId}
                          onChange={setAskDeptId}
                          placeholder={t.tickets.selectDepartment}
                          className="w-full"
                          options={departments.map((d) => ({
                            value: d.id,
                            label: d.name,
                          }))}
                        />
                        <textarea
                          rows={2}
                          required
                          value={askBody}
                          onChange={(e) => setAskBody(e.target.value)}
                          placeholder={t.tickets.askPlaceholder}
                          className="w-full resize-none rounded border border-zinc-300 bg-white p-2 text-xs text-zinc-950 focus:border-zinc-950 focus:outline-none"
                        />
                        <div className="flex justify-end">
                          <button
                            type="submit"
                            disabled={sendingAsk || !askDeptId || !askBody.trim()}
                            className="inline-flex items-center gap-1.5 rounded bg-zinc-950 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
                          >
                            <Send className="h-3 w-3" strokeWidth={1.75} />
                            {t.tickets.sendConsultation}
                          </button>
                        </div>
                      </>
                    )}
                  </form>
                )}

                {/* Linked Internal Consultations Strip */}
                {consultations.length > 0 && (
                  <div className="mt-3 space-y-1.5 border-t border-zinc-100 pt-3">
                    <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                      <Building2 className="h-3 w-3" strokeWidth={1.75} />
                      {t.tickets.consultationsTitle} ({consultations.length})
                    </div>
                    {consultations.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => onOpenInternalRequest(c.id)}
                        className="flex w-full items-center justify-between gap-3 rounded border border-zinc-200 bg-zinc-50 px-3 py-2 text-left text-xs transition-colors hover:border-zinc-950 hover:bg-white"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[11px] font-semibold text-zinc-950">
                              INT-{c.requestNumber} · {c.department.name}
                            </span>
                            <span className="rounded border border-zinc-300 bg-white px-1.5 py-0.5 font-mono text-[10px] uppercase text-zinc-700">
                              {c.status}
                            </span>
                          </div>
                          {c.lastMessage && (
                            <p className="mt-0.5 truncate text-[11px] text-zinc-600">
                              {c.lastMessage.senderName}: {c.lastMessage.body}
                            </p>
                          )}
                        </div>
                        <ArrowUpRight
                          className="h-3.5 w-3.5 shrink-0 text-zinc-500"
                          strokeWidth={1.75}
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div
                ref={threadScrollRef}
                className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-zinc-50/70 p-4"
              >
                {thread.map((msg) => {
                  const isAgent = msg.senderType === "agent";
                  const isBot = msg.senderType === "bot";
                  const isSystem = msg.senderType === "system";
                  return (
                    <div
                      key={msg.id}
                      className={`rounded border p-3.5 ${
                        isSystem
                          ? "border-dashed border-zinc-300 bg-zinc-100/80 text-zinc-700"
                          : isBot
                            ? "border-zinc-300 bg-zinc-100 text-zinc-900"
                            : msg.isInternalNote
                              ? "border-dashed border-zinc-400 bg-zinc-100"
                              : isAgent
                                ? "border-zinc-900 bg-zinc-950 text-white"
                                : "border-zinc-200 bg-white text-zinc-950"
                      }`}
                    >
                      <div className="mb-1.5 flex items-center justify-between text-[11px]">
                        <div className="flex items-center gap-2 font-medium">
                          <span>{msg.senderName}</span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] uppercase tracking-wider ${
                              isSystem
                                ? "bg-zinc-200 text-zinc-700"
                                : isBot
                                  ? "bg-zinc-950 text-white"
                                  : msg.isInternalNote
                                    ? "bg-zinc-200 text-zinc-800"
                                    : isAgent
                                      ? "bg-zinc-800 text-zinc-200"
                                      : "bg-zinc-100 text-zinc-600"
                            }`}
                          >
                            {isSystem ? (
                              <span className="inline-flex items-center gap-1">
                                <Clock
                                  className="h-2.5 w-2.5"
                                  strokeWidth={1.75}
                                />
                                {t.tickets.systemSender}
                              </span>
                            ) : isBot ? (
                              <span className="inline-flex items-center gap-1">
                                <Bot
                                  className="h-2.5 w-2.5"
                                  strokeWidth={1.75}
                                />
                                {t.tickets.botSender}
                              </span>
                            ) : msg.isInternalNote ? (
                              <span className="inline-flex items-center gap-1">
                                <Lock
                                  className="h-2.5 w-2.5"
                                  strokeWidth={1.75}
                                />
                                {t.tickets.internalNote}
                              </span>
                            ) : isAgent ? (
                              t.tickets.agent
                            ) : (
                              t.tickets.customer
                            )}
                          </span>
                        </div>
                        <span className="font-mono text-zinc-400">
                          {new Date(msg.createdAt).toLocaleString(dateLocale)}
                        </span>
                      </div>
                      {msg.body && (
                        <p className="whitespace-pre-wrap text-sm leading-relaxed">
                          {msg.body}
                        </p>
                      )}
                      {msg.attachments && msg.attachments.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-2">
                          {msg.attachments.map((att) => {
                            const previewUrl = getAgentAttachmentUrl(att.id);
                            const downloadUrl = getAgentAttachmentUrl(
                              att.id,
                              true
                            );
                            const dark = isAgent && !msg.isInternalNote;
                            return (
                              <div
                                key={att.id}
                                className={`overflow-hidden rounded border ${
                                  dark
                                    ? "border-zinc-700 bg-zinc-900"
                                    : "border-zinc-200 bg-zinc-50"
                                }`}
                              >
                                {isImageExt(att.extension) && (
                                  <button
                                    type="button"
                                    onClick={() => setInspectingFile(att)}
                                    className="group relative block border-b border-zinc-200/20 text-left"
                                  >
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                      src={previewUrl}
                                      alt={att.originalName}
                                      className="max-h-40 max-w-[220px] object-cover transition-opacity group-hover:opacity-85"
                                    />
                                    <span className="pointer-events-none absolute right-2 top-2 inline-flex h-6 w-6 items-center justify-center rounded border border-zinc-700 bg-zinc-950/80 text-white opacity-0 transition-opacity group-hover:opacity-100">
                                      <Maximize2
                                        className="h-3 w-3"
                                        strokeWidth={1.75}
                                      />
                                    </span>
                                  </button>
                                )}
                                <div
                                  className={`flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] ${
                                    dark ? "text-zinc-200" : "text-zinc-800"
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={() => setInspectingFile(att)}
                                    className={`inline-flex items-center gap-1.5 hover:underline ${
                                      dark ? "text-zinc-100" : "text-zinc-900"
                                    }`}
                                    title={
                                      locale === "tr"
                                        ? "İndirmeden İncele"
                                        : "Inspect Without Downloading"
                                    }
                                  >
                                    <FileText
                                      className="h-3.5 w-3.5 shrink-0"
                                      strokeWidth={1.75}
                                    />
                                    <span className="max-w-[140px] truncate font-mono">
                                      {att.originalName}
                                    </span>
                                    <span className="font-mono opacity-60">
                                      {formatFileSize(att.sizeBytes)}
                                    </span>
                                    <Eye
                                      className="ml-0.5 h-3.5 w-3.5 shrink-0"
                                      strokeWidth={1.75}
                                    />
                                  </button>
                                  <a
                                    href={downloadUrl}
                                    title={
                                      locale === "tr" ? "İndir" : "Download"
                                    }
                                    className={`ml-1 rounded border p-1 ${
                                      dark
                                        ? "border-zinc-700 text-zinc-300 hover:border-zinc-400 hover:text-white"
                                        : "border-zinc-200 text-zinc-600 hover:border-zinc-950 hover:text-zinc-950"
                                    }`}
                                  >
                                    <Download
                                      className="h-3 w-3 shrink-0"
                                      strokeWidth={1.75}
                                    />
                                  </a>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Live Customer Keystroke Sneak-Peek Bubble */}
                {activeThreadLiveDraft && (
                  <div className="rounded border border-dashed border-zinc-900 bg-white p-3.5">
                    <div className="mb-1.5 flex items-center justify-between text-[11px]">
                      <span className="inline-flex items-center gap-1.5 font-medium text-zinc-950">
                        <Keyboard
                          className="h-3.5 w-3.5 animate-pulse"
                          strokeWidth={1.75}
                        />
                        {t.tickets.liveTypingNow}
                      </span>
                      <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                        LIVE
                      </span>
                    </div>
                    <p className="whitespace-pre-wrap font-mono text-sm leading-relaxed text-zinc-800">
                      {activeThreadLiveDraft.draftText}
                      <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-zinc-950 align-middle" />
                    </p>
                  </div>
                )}
              </div>

              {detail.status === "resolved" || detail.status === "closed" ? (
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-zinc-200 bg-zinc-50 p-3.5">
                  <div className="flex items-center gap-2 text-xs text-zinc-700">
                    <Archive
                      className="h-4 w-4 shrink-0 text-zinc-900"
                      strokeWidth={1.75}
                    />
                    <span>{t.tickets.closedComposerNotice}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleUpdateField({ status: "open" })}
                    className="inline-flex items-center gap-1.5 rounded bg-zinc-950 px-3.5 py-2 text-xs font-medium text-white hover:bg-zinc-800"
                  >
                    <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
                    {t.tickets.actionReopen}
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={handleSendReply}
                  className="shrink-0 border-t border-zinc-200 bg-white p-3.5"
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex rounded border border-zinc-200 bg-zinc-50 p-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() => setIsInternalNote(false)}
                        className={`rounded px-2.5 py-1 font-medium transition-colors ${
                          !isInternalNote
                            ? "bg-zinc-950 text-white"
                            : "text-zinc-600 hover:text-zinc-950"
                        }`}
                      >
                        {t.tickets.publicReply}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsInternalNote(true);
                          if (detail) sendAgentTyping(detail.id, false);
                        }}
                        className={`inline-flex items-center gap-1 rounded px-2.5 py-1 font-medium transition-colors ${
                          isInternalNote
                            ? "bg-zinc-950 text-white"
                            : "text-zinc-600 hover:text-zinc-950"
                        }`}
                      >
                        <Lock className="h-3 w-3" strokeWidth={1.75} />
                        {t.tickets.internalNote}
                      </button>
                    </div>

                    {canned.length > 0 && (
                      <MonoSelect
                        value=""
                        align="right"
                        placeholder={t.tickets.insertCanned}
                        icon={
                          <FileText className="h-3.5 w-3.5" strokeWidth={1.75} />
                        }
                        onChange={(val) => {
                          const found = canned.find((c) => c.id === val);
                          if (found) {
                            setReplyBody((prev) =>
                              prev ? `${prev}\n${found.body}` : found.body
                            );
                          }
                        }}
                        options={canned.map((c) => ({
                          value: c.id,
                          label: `/${c.shortcut} — ${c.title}`,
                        }))}
                      />
                    )}
                  </div>

                <textarea
                  ref={replyTextareaRef}
                  rows={2}
                  required={pendingFiles.length === 0}
                  value={replyBody}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setReplyBody(nextVal);
                    if (detail && !isInternalNote) {
                      sendAgentTyping(detail.id, nextVal.trim().length > 0);
                    }
                  }}
                  onBlur={() => {
                    if (detail) sendAgentTyping(detail.id, false);
                  }}
                  placeholder={
                    isInternalNote
                      ? t.tickets.internalPlaceholder
                      : t.tickets.publicPlaceholder
                  }
                  className="w-full resize-none rounded border border-zinc-300 bg-white p-2.5 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none"
                />

                {pendingFiles.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {pendingFiles.map((f) => (
                      <span
                        key={f.id}
                        className="inline-flex items-center gap-1.5 rounded border border-zinc-300 bg-zinc-50 px-2 py-1 font-mono text-[11px] text-zinc-800"
                      >
                        <Paperclip className="h-3 w-3" strokeWidth={1.75} />
                        <span className="max-w-[160px] truncate">
                          {f.originalName}
                        </span>
                        <span className="text-zinc-400">
                          ({formatFileSize(f.sizeBytes)})
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setPendingFiles((prev) =>
                              prev.filter((item) => item.id !== f.id)
                            )
                          }
                          className="text-zinc-500 hover:text-zinc-950"
                        >
                          <X className="h-3 w-3" strokeWidth={1.75} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <div>
                    {canAgentUpload && (
                      <>
                        <input
                          ref={fileInputRef}
                          type="file"
                          className="hidden"
                          accept={fileConfig?.allowedExtensions
                            .map((ext) => `.${ext}`)
                            .join(",")}
                          onChange={(e) => void handleFileSelect(e)}
                        />
                        <button
                          type="button"
                          disabled={uploading || pendingFiles.length >= 5}
                          onClick={() => fileInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 rounded border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:border-zinc-950 hover:text-zinc-950 disabled:opacity-50"
                        >
                          <Paperclip className="h-3.5 w-3.5" strokeWidth={1.75} />
                          {uploading
                            ? t.tickets.uploadingFile
                            : t.tickets.attachFile}
                        </button>
                      </>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={
                      sending ||
                      uploading ||
                      (!replyBody.trim() && pendingFiles.length === 0)
                    }
                    className="inline-flex items-center gap-2 rounded bg-zinc-950 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-zinc-800 disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" strokeWidth={1.75} />
                    {sending
                      ? t.tickets.sending
                      : isInternalNote
                        ? t.tickets.saveInternal
                        : t.tickets.sendReply}
                  </button>
                </div>
              </form>
              )}
            </>
          )}
        </div>
      </div>

      <FileInspectorModal
        attachment={inspectingFile}
        onClose={() => setInspectingFile(null)}
      />

      {/* Monochrome Welcome Message (A-Destek Bot) Configuration Modal */}
      {showWelcomeModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4"
          onClick={() => setShowWelcomeModal(false)}
        >
          <form
            onSubmit={handleSaveWelcome}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl overflow-hidden rounded border border-zinc-950 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-zinc-200 bg-zinc-950 px-5 py-3.5 text-white">
              <div className="flex items-center gap-2">
                <Bot className="h-4 w-4" strokeWidth={1.75} />
                <span className="text-sm font-semibold">
                  {t.tickets.welcomeBotTitle}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowWelcomeModal(false)}
                className="rounded border border-zinc-700 p-1 text-zinc-300 hover:border-white hover:text-white"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>

            <div className="max-h-[75vh] space-y-4 overflow-y-auto p-5">
              <div className="flex items-center justify-between gap-4 rounded border border-zinc-200 bg-zinc-50 p-3.5">
                <p className="text-xs leading-relaxed text-zinc-600">
                  {t.tickets.welcomeBotDesc}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setWelcomeConfig((prev) => ({
                      ...prev,
                      enabled: !prev.enabled,
                    }))
                  }
                  className={`min-w-[84px] shrink-0 rounded border px-3 py-1.5 text-xs font-medium transition-colors ${
                    welcomeConfig.enabled
                      ? "border-zinc-950 bg-zinc-950 text-white"
                      : "border-zinc-300 bg-white text-zinc-600 hover:border-zinc-950"
                  }`}
                >
                  {welcomeConfig.enabled ? t.common.enabled : t.common.disabled}
                </button>
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  {t.tickets.welcomeBotNameLabel}
                </label>
                <input
                  type="text"
                  required
                  value={welcomeConfig.botName}
                  onChange={(e) =>
                    setWelcomeConfig((prev) => ({
                      ...prev,
                      botName: e.target.value,
                    }))
                  }
                  className="w-full rounded border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  {t.tickets.welcomeBotTrLabel}
                </label>
                <textarea
                  rows={3}
                  value={welcomeConfig.messageTr}
                  onChange={(e) =>
                    setWelcomeConfig((prev) => ({
                      ...prev,
                      messageTr: e.target.value,
                    }))
                  }
                  className="w-full resize-none rounded border border-zinc-300 bg-white p-2.5 text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  {t.tickets.welcomeBotEnLabel}
                </label>
                <textarea
                  rows={3}
                  value={welcomeConfig.messageEn}
                  onChange={(e) =>
                    setWelcomeConfig((prev) => ({
                      ...prev,
                      messageEn: e.target.value,
                    }))
                  }
                  className="w-full resize-none rounded border border-zinc-300 bg-white p-2.5 text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
                />
              </div>

              {welcomeConfig.enabled && (
                <div className="rounded border border-zinc-200 bg-zinc-50 p-3.5">
                  <div className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                    {t.tickets.welcomeBotPreview}
                  </div>
                  <div className="rounded border border-zinc-300 bg-white p-3">
                    <div className="mb-1 flex items-center gap-1.5 font-mono text-[11px] font-semibold text-zinc-950">
                      <Bot className="h-3.5 w-3.5" strokeWidth={1.75} />
                      <span>{welcomeConfig.botName || "A-Destek Bot"}</span>
                      <span className="rounded bg-zinc-950 px-1.5 py-0.5 text-[9px] uppercase text-white">
                        BOT
                      </span>
                    </div>
                    <p className="whitespace-pre-wrap text-xs leading-relaxed text-zinc-700">
                      {(locale === "en"
                        ? welcomeConfig.messageEn || welcomeConfig.messageTr
                        : welcomeConfig.messageTr || welcomeConfig.messageEn) ||
                        "..."}
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-zinc-200 bg-zinc-50 px-5 py-3">
              <button
                type="button"
                onClick={() => setShowWelcomeModal(false)}
                className="rounded border border-zinc-300 bg-white px-3.5 py-1.5 text-xs font-medium text-zinc-700 hover:border-zinc-950 hover:text-zinc-950"
              >
                {t.common.disabled === "Kapalı" ? "İptal" : "Cancel"}
              </button>
              <button
                type="submit"
                disabled={savingWelcome}
                className="inline-flex items-center gap-1.5 rounded bg-zinc-950 px-4 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" strokeWidth={1.75} />
                {savingWelcome ? t.common.processing : t.tickets.welcomeBotSave}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
