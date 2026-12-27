"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Archive,
  ArrowLeft,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleDot,
  Clock,
  Download,
  Eye,
  FileText,
  Inbox,
  Link2,
  Lock,
  Maximize2,
  MessageSquare,
  Paperclip,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  API_URL,
  apiFetch,
  getAgentAttachmentUrl,
  getStoredToken,
  uploadAgentFile,
  type AttachmentDto,
  type AuthUser,
  type DepartmentDto,
  type FileSharingConfigDto,
  type InternalMessageDto,
  type InternalRequestDetailDto,
  type InternalRequestListItemDto,
  type LicenseStateDto,
} from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { PriorityBadge, RoleBadge } from "./badges";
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

interface InternalDeskViewProps {
  currentUser: AuthUser;
  agents: AuthUser[];
  departments: DepartmentDto[];
  license: LicenseStateDto | null;
  fileConfig: FileSharingConfigDto | null;
  initialRequestId?: string | null;
  onRefreshWorkspace: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function InternalDeskView({
  currentUser,
  agents,
  departments,
  license,
  fileConfig,
  initialRequestId,
  onRefreshWorkspace,
  onNotify,
}: InternalDeskViewProps) {
  const { locale, t } = useI18n();
  const dateLocale = locale === "tr" ? "tr-TR" : "en-US";
  const isAdmin = currentUser.role === "owner" || currentUser.role === "admin";
  const canUpload =
    Boolean(fileConfig?.enabled) && Boolean(fileConfig?.allowAgentUploads);

  const [subTab, setSubTab] = useState<"requests" | "departments">("requests");
  const [queueView, setQueueView] = useState<"active" | "archived">("active");
  const [counts, setCounts] = useState<{ active: number; archived: number }>({
    active: 0,
    archived: 0,
  });
  const [requests, setRequests] = useState<InternalRequestListItemDto[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialRequestId ?? null
  );
  const [detail, setDetail] = useState<InternalRequestDetailDto | null>(null);
  const [thread, setThread] = useState<InternalMessageDto[]>([]);
  const [deptFilter, setDeptFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);

  const [showNewForm, setShowNewForm] = useState(false);
  const [newDeptId, setNewDeptId] = useState(departments[0]?.id ?? "");
  const [newSubject, setNewSubject] = useState("");
  const [newPriority, setNewPriority] = useState("normal");
  const [newBody, setNewBody] = useState("");
  const [creatingReq, setCreatingReq] = useState(false);

  const [replyBody, setReplyBody] = useState("");
  const [sendingReply, setSendingReply] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<AttachmentDto[]>([]);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [inspectingFile, setInspectingFile] = useState<AttachmentDto | null>(
    null
  );
  const [showLinkedContext, setShowLinkedContext] = useState(true);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const threadScrollRef = useRef<HTMLDivElement | null>(null);
  const replyTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Department management states
  const [deptName, setDeptName] = useState("");
  const [deptDesc, setDeptDesc] = useState("");
  const [creatingDept, setCreatingDept] = useState(false);
  const [assignPick, setAssignPick] = useState<Record<string, string>>({});

  const selectedIdRef = useRef<string | null>(null);
  selectedIdRef.current = selectedId;

  useEffect(() => {
    if (initialRequestId) {
      setSubTab("requests");
      setSelectedId(initialRequestId);
    }
  }, [initialRequestId]);

  useEffect(() => {
    if (!newDeptId && departments[0]?.id) {
      setNewDeptId(departments[0].id);
    }
  }, [departments, newDeptId]);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      qs.set("view", queueView);
      if (deptFilter !== "all") qs.set("departmentId", deptFilter);
      if (statusFilter !== "all") qs.set("status", statusFilter);
      const res = await apiFetch<{
        requests: InternalRequestListItemDto[];
        counts?: { active: number; archived: number };
      }>(`/v1/internal-requests?${qs.toString()}`);
      setRequests(res.requests);
      if (res.counts) {
        setCounts(res.counts);
      }
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : "Failed to load internal requests."
      );
    } finally {
      setLoading(false);
    }
  }, [queueView, deptFilter, statusFilter, onNotify]);

  const loadDetail = useCallback(
    async (id: string) => {
      try {
        const res = await apiFetch<{
          request: InternalRequestDetailDto;
          messages: InternalMessageDto[];
        }>(`/v1/internal-requests/${id}`);
        setDetail(res.request);
        setThread(res.messages);
      } catch (err) {
        onNotify(
          err instanceof Error ? err.message : "Failed to load request."
        );
      }
    },
    [onNotify]
  );

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  useEffect(() => {
    if (selectedId) {
      void loadDetail(selectedId);
    } else {
      setDetail(null);
      setThread([]);
    }
  }, [selectedId, loadDetail]);

  useEffect(() => {
    const el = threadScrollRef.current;
    if (!el) return;
    requestAnimationFrame(() => {
      el.scrollTop = el.scrollHeight;
    });
  }, [detail?.id, thread.length]);

  useEffect(() => {
    if (!detail || detail.status === "closed") return;
    requestAnimationFrame(() => {
      replyTextareaRef.current?.focus({ preventScroll: true });
    });
  }, [detail?.id, detail?.status]);

  // Live SSE auto-refresh for internal consultations
  useEffect(() => {
    const token = getStoredToken();
    if (!token) return;
    const es = new EventSource(
      `${API_URL}/v1/live/stream?token=${encodeURIComponent(token)}`
    );
    es.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data) as {
          type: string;
          requestId?: string;
        };
        if (data.type === "internal_event") {
          void loadRequests();
          if (data.requestId && selectedIdRef.current === data.requestId) {
            void loadDetail(data.requestId);
          }
        }
      } catch {
        // ignore
      }
    };
    return () => es.close();
  }, [loadRequests, loadDetail]);

  async function handleCreateRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!newDeptId || !newSubject.trim() || !newBody.trim()) return;
    setCreatingReq(true);
    try {
      const res = await apiFetch<{ request: { id: string } }>(
        "/v1/internal-requests",
        {
          method: "POST",
          body: JSON.stringify({
            departmentId: newDeptId,
            subject: newSubject.trim(),
            body: newBody.trim(),
            priority: newPriority,
          }),
        }
      );
      setNewSubject("");
      setNewBody("");
      setShowNewForm(false);
      await loadRequests();
      setSelectedId(res.request.id);
      onNotify(t.internal.toastReqCreated);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to create request.");
    } finally {
      setCreatingReq(false);
    }
  }

  async function handleFilePick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadingFile(true);
    try {
      const uploaded = await uploadAgentFile(file);
      setPendingFiles((prev) => [...prev, uploaded]);
      onNotify(t.tickets.fileAttached);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploadingFile(false);
    }
  }

  async function handleSendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!detail || (!replyBody.trim() && pendingFiles.length === 0)) return;
    setSendingReply(true);
    try {
      await apiFetch(`/v1/internal-requests/${detail.id}/messages`, {
        method: "POST",
        body: JSON.stringify({
          body: replyBody.trim(),
          attachmentIds: pendingFiles.map((f) => f.id),
        }),
      });
      setReplyBody("");
      setPendingFiles([]);
      await Promise.all([loadDetail(detail.id), loadRequests()]);
      onNotify(t.internal.toastReplySent);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Reply failed.");
    } finally {
      setSendingReply(false);
    }
  }

  async function handleUpdateStatus(status: string) {
    if (!detail) return;
    const closingNow = status === "closed";
    const reopeningNow = detail.status === "closed" && status !== "closed";
    try {
      await apiFetch(`/v1/internal-requests/${detail.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      if (closingNow && queueView === "active") {
        setSelectedId(null);
        await loadRequests();
        onNotify(t.internal.toastArchived);
      } else if (reopeningNow && queueView === "archived") {
        setSelectedId(null);
        await loadRequests();
        onNotify(t.internal.toastReopened);
      } else {
        await Promise.all([loadDetail(detail.id), loadRequests()]);
        onNotify(
          closingNow
            ? t.internal.toastArchived
            : reopeningNow
              ? t.internal.toastReopened
              : t.internal.toastStatusUpdated
        );
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Update failed.");
    }
  }

  async function handleCreateDepartment(e: React.FormEvent) {
    e.preventDefault();
    if (!deptName.trim()) return;
    setCreatingDept(true);
    try {
      await apiFetch("/v1/departments", {
        method: "POST",
        body: JSON.stringify({
          name: deptName.trim(),
          description: deptDesc.trim() || null,
        }),
      });
      setDeptName("");
      setDeptDesc("");
      await onRefreshWorkspace();
      onNotify(t.internal.toastDeptCreated);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : "Failed to create department."
      );
    } finally {
      setCreatingDept(false);
    }
  }

  async function handleDeleteDepartment(id: string) {
    try {
      await apiFetch(`/v1/departments/${id}`, { method: "DELETE" });
      await onRefreshWorkspace();
      onNotify(t.internal.toastDeptDeleted);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  async function handleAssignMember(deptId: string) {
    const userId = assignPick[deptId];
    if (!userId) return;
    try {
      await apiFetch(`/v1/departments/${deptId}/members`, {
        method: "POST",
        body: JSON.stringify({ userId }),
      });
      setAssignPick((prev) => ({ ...prev, [deptId]: "" }));
      await onRefreshWorkspace();
      onNotify(t.internal.toastMemberAssigned);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Assign failed.");
    }
  }

  async function handleRemoveMember(deptId: string, userId: string) {
    try {
      await apiFetch(`/v1/departments/${deptId}/members/${userId}`, {
        method: "DELETE",
      });
      await onRefreshWorkspace();
      onNotify(t.internal.toastMemberRemoved);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Remove failed.");
    }
  }

  function renderAttachments(atts: AttachmentDto[] | undefined, dark: boolean) {
    if (!atts || atts.length === 0) return null;
    return (
      <div className="mt-2.5 flex flex-wrap gap-2">
        {atts.map((att) => {
          const previewUrl = getAgentAttachmentUrl(att.id, false);
          const downloadUrl = getAgentAttachmentUrl(att.id, true);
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
                    className="max-h-36 max-w-[200px] object-cover transition-opacity group-hover:opacity-85"
                  />
                  <span className="pointer-events-none absolute right-2 top-2 inline-flex h-6 w-6 items-center justify-center rounded border border-zinc-700 bg-zinc-950/80 text-white opacity-0 transition-opacity group-hover:opacity-100">
                    <Maximize2 className="h-3 w-3" strokeWidth={1.75} />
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
                  <FileText className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                  <span className="max-w-[140px] truncate font-mono">
                    {att.originalName}
                  </span>
                  <span className="font-mono opacity-60">
                    {formatFileSize(att.sizeBytes)}
                  </span>
                  <Eye className="ml-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                </button>
                <a
                  href={downloadUrl}
                  title={locale === "tr" ? "İndir" : "Download"}
                  className={`ml-1 rounded border p-1 ${
                    dark
                      ? "border-zinc-700 text-zinc-300 hover:border-zinc-400 hover:text-white"
                      : "border-zinc-200 text-zinc-600 hover:border-zinc-950 hover:text-zinc-950"
                  }`}
                >
                  <Download className="h-3 w-3 shrink-0" strokeWidth={1.75} />
                </a>
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  function renderStatusBadge(status: string) {
    if (status === "open") {
      return (
        <span className="inline-flex items-center gap-1 rounded border border-zinc-950 bg-zinc-950 px-2 py-0.5 text-[11px] font-medium text-white">
          <CircleDot className="h-3 w-3" strokeWidth={1.75} />
          {t.internal.statusOpen}
        </span>
      );
    }
    if (status === "in_progress") {
      return (
        <span className="inline-flex items-center gap-1 rounded border border-zinc-700 bg-zinc-800 px-2 py-0.5 text-[11px] font-medium text-zinc-100">
          <Clock className="h-3 w-3" strokeWidth={1.75} />
          {t.internal.statusInProgress}
        </span>
      );
    }
    if (status === "answered") {
      return (
        <span className="inline-flex items-center gap-1 rounded border border-zinc-400 bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-950">
          <CheckCircle2 className="h-3 w-3" strokeWidth={1.75} />
          {t.internal.statusAnswered}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[11px] font-medium text-zinc-500">
        {t.internal.statusClosed}
      </span>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      {/* Top Sub-Navigation */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border border-zinc-200 bg-white p-2.5">
        <div className="inline-flex rounded border border-zinc-200 bg-zinc-50 p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setSubTab("requests")}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-medium transition-colors ${
              subTab === "requests"
                ? "bg-zinc-950 text-white"
                : "text-zinc-600 hover:text-zinc-950"
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" strokeWidth={1.75} />
            {t.internal.tabRequests}
          </button>
          <button
            type="button"
            onClick={() => setSubTab("departments")}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-medium transition-colors ${
              subTab === "departments"
                ? "bg-zinc-950 text-white"
                : "text-zinc-600 hover:text-zinc-950"
            }`}
          >
            <Building2 className="h-3.5 w-3.5" strokeWidth={1.75} />
            {t.internal.tabDepartments} ({departments.length})
          </button>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded border border-dashed border-zinc-400 bg-zinc-50 px-2.5 py-1 font-mono text-[11px] text-zinc-700">
          <Lock className="h-3 w-3" strokeWidth={1.75} />
          {t.internal.internalOnlyBadge}
        </span>
      </div>

      {subTab === "requests" ? (
        <>
          {/* Filter + Active/Archived Tabs + Create Bar */}
          <div
            className={`${
              selectedId ? "hidden lg:flex" : "flex"
            } shrink-0 flex-wrap items-center justify-between gap-2 border border-zinc-200 bg-white p-2.5`}
          >
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded border border-zinc-200 bg-zinc-50 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setQueueView("active");
                    setStatusFilter("all");
                    setSelectedId(null);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 font-medium transition-colors ${
                    queueView === "active"
                      ? "bg-zinc-950 text-white"
                      : "text-zinc-600 hover:text-zinc-950"
                  }`}
                >
                  <Inbox className="h-3.5 w-3.5" strokeWidth={1.75} />
                  {t.internal.tabActive} ({counts.active})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setQueueView("archived");
                    setStatusFilter("all");
                    setSelectedId(null);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 font-medium transition-colors ${
                    queueView === "archived"
                      ? "bg-zinc-950 text-white"
                      : "text-zinc-600 hover:text-zinc-950"
                  }`}
                >
                  <Archive className="h-3.5 w-3.5" strokeWidth={1.75} />
                  {t.internal.tabArchived} ({counts.archived})
                </button>
              </div>

              <MonoSelect
                value={deptFilter}
                onChange={setDeptFilter}
                options={[
                  { value: "all", label: t.internal.allDepartments },
                  ...departments.map((d) => ({ value: d.id, label: d.name })),
                ]}
              />

              {queueView === "active" && (
                <MonoSelect
                  value={statusFilter}
                  onChange={setStatusFilter}
                  options={[
                    { value: "all", label: t.internal.allStatuses },
                    { value: "open", label: t.internal.statusOpen },
                    { value: "in_progress", label: t.internal.statusInProgress },
                    { value: "answered", label: t.internal.statusAnswered },
                  ]}
                />
              )}

              <button
                type="button"
                onClick={() => void loadRequests()}
                className="inline-flex items-center gap-1.5 rounded border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:border-zinc-400 hover:text-zinc-950"
              >
                <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
                {t.common.refresh}
              </button>
            </div>

            <button
              type="button"
              disabled={departments.length === 0}
              onClick={() => setShowNewForm((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded bg-zinc-950 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
              {t.internal.newRequestBtn}
            </button>
          </div>

          {/* Inline New Internal Request Drawer */}
          {showNewForm && (
            <form
              onSubmit={handleCreateRequest}
              className="space-y-3 border border-zinc-950 bg-white p-5"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-zinc-950">
                  {t.internal.createReqTitle}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowNewForm(false)}
                  className="text-zinc-400 hover:text-zinc-950"
                >
                  <X className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <MonoSelect
                  size="md"
                  value={newDeptId}
                  onChange={setNewDeptId}
                  options={departments.map((d) => ({
                    value: d.id,
                    label: d.name,
                  }))}
                />
                <input
                  type="text"
                  required
                  minLength={3}
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  placeholder={t.internal.subjectPlaceholder}
                  className="rounded border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
                />
                <MonoSelect
                  size="md"
                  value={newPriority}
                  onChange={setNewPriority}
                  options={[
                    { value: "low", label: t.priority.low },
                    { value: "normal", label: t.priority.normal },
                    { value: "high", label: t.priority.high },
                    { value: "urgent", label: t.priority.urgent },
                  ]}
                />
              </div>
              <textarea
                rows={3}
                required
                value={newBody}
                onChange={(e) => setNewBody(e.target.value)}
                placeholder={t.internal.bodyPlaceholder}
                className="w-full rounded border border-zinc-300 bg-white p-2.5 text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={creatingReq}
                  className="inline-flex items-center gap-2 rounded bg-zinc-950 px-4 py-2 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" strokeWidth={1.75} />
                  {t.internal.submitRequest}
                </button>
              </div>
            </form>
          )}

          {/* Split Internal Queue + Conversation (Master-Detail on < lg) */}
          <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-12">
            <div
              className={`${
                selectedId ? "hidden lg:flex" : "flex"
              } min-h-0 flex-col overflow-hidden border border-zinc-200 bg-white lg:col-span-5`}
            >
              <div className="flex shrink-0 items-center justify-between border-b border-zinc-200 px-4 py-2 text-xs font-medium uppercase tracking-wider text-zinc-500">
                <span>
                  {t.internal.tabRequests} ({requests.length})
                </span>
                <span>{t.tickets.updated}</span>
              </div>

              <div className="min-h-0 flex-1 divide-y divide-zinc-100 overflow-y-auto">
                {loading ? (
                  <div className="p-8 text-center text-xs text-zinc-400">
                    {t.tickets.loadingQueue}
                  </div>
                ) : requests.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 p-10 text-center">
                    <Building2
                      className="h-7 w-7 text-zinc-300"
                      strokeWidth={1.5}
                    />
                    <p className="text-xs text-zinc-500">
                      {t.internal.emptyRequests}
                    </p>
                  </div>
                ) : (
                  requests.map((item) => {
                    const active = selectedId === item.id;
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
                        <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-zinc-500">
                          <span>
                            INT-{item.requestNumber} · {item.department.name}
                          </span>
                          <span>
                            {new Date(item.updatedAt).toLocaleDateString(
                              dateLocale
                            )}
                          </span>
                        </div>
                        <div className="mt-1 truncate text-sm font-medium text-zinc-950">
                          {item.subject}
                        </div>
                        {item.linkedTicket && (
                          <div className="mt-1 inline-flex items-center gap-1 rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 font-mono text-[10px] text-zinc-600">
                            <Link2 className="h-2.5 w-2.5" strokeWidth={1.75} />
                            #{item.linkedTicket.ticketNumber} ·{" "}
                            {item.linkedTicket.subject}
                          </div>
                        )}
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <span className="text-xs text-zinc-500">
                            {item.requester.name}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <PriorityBadge priority={item.priority} />
                            {renderStatusBadge(item.status)}
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            <div
              className={`${
                selectedId ? "flex" : "hidden lg:flex"
              } min-h-0 flex-col overflow-hidden border border-zinc-200 bg-white lg:col-span-7`}
            >
              {!detail ? (
                <div className="flex flex-1 flex-col items-center justify-center gap-2 p-12 text-center">
                  <Building2
                    className="h-8 w-8 text-zinc-300"
                    strokeWidth={1.5}
                  />
                  <p className="text-sm font-medium text-zinc-700">
                    {t.internal.selectRequestTitle}
                  </p>
                  <p className="max-w-sm text-xs text-zinc-400">
                    {t.internal.selectRequestSub}
                  </p>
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
                          <span>INT-{detail.requestNumber}</span>
                          <span>/</span>
                          <span className="font-semibold text-zinc-900">
                            {detail.department.name}
                          </span>
                        </div>
                        <h2 className="mt-1 text-base font-semibold text-zinc-950">
                          {detail.subject}
                        </h2>
                        <div className="mt-1 text-xs text-zinc-500">
                          {t.internal.requesterLabel}:{" "}
                          <span className="font-medium text-zinc-900">
                            {detail.requester.name}
                          </span>{" "}
                          ({detail.requester.email})
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <MonoSelect
                          value={detail.status}
                          align="right"
                          onChange={(val) => void handleUpdateStatus(val)}
                          options={[
                            { value: "open", label: t.internal.statusOpen },
                            {
                              value: "in_progress",
                              label: t.internal.statusInProgress,
                            },
                            {
                              value: "answered",
                              label: t.internal.statusAnswered,
                            },
                            { value: "closed", label: t.internal.statusClosed },
                          ]}
                        />

                        {detail.status === "closed" ? (
                          <button
                            type="button"
                            onClick={() => void handleUpdateStatus("open")}
                            className="inline-flex h-8 items-center gap-1.5 rounded border border-zinc-950 bg-zinc-950 px-2.5 text-xs font-medium text-white hover:bg-zinc-800"
                          >
                            <RotateCcw
                              className="h-3.5 w-3.5"
                              strokeWidth={1.75}
                            />
                            {t.internal.actionReopen}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void handleUpdateStatus("closed")}
                            className="inline-flex h-8 items-center gap-1.5 rounded border border-zinc-950 bg-zinc-950 px-2.5 text-xs font-medium text-white hover:bg-zinc-800"
                          >
                            <Archive
                              className="h-3.5 w-3.5"
                              strokeWidth={1.75}
                            />
                            {t.internal.actionCloseArchive}
                          </button>
                        )}
                      </div>
                    </div>

                    {detail.status === "closed" && (
                      <div className="mt-3 flex items-start gap-2 rounded border border-zinc-300 bg-zinc-50 px-3.5 py-2 text-xs">
                        <Archive
                          className="mt-0.5 h-4 w-4 shrink-0 text-zinc-900"
                          strokeWidth={1.75}
                        />
                        <div>
                          <div className="font-semibold text-zinc-950">
                            {t.internal.archivedBannerTitle}
                          </div>
                          <p className="mt-0.5 text-[11px] text-zinc-500">
                            {t.internal.archivedBannerSub}
                          </p>
                        </div>
                      </div>
                    )}

                    {detail.linkedTicket && (
                      <div className="mt-3 rounded border border-dashed border-zinc-400 bg-zinc-50 text-xs">
                        <button
                          type="button"
                          onClick={() => setShowLinkedContext((prev) => !prev)}
                          className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left"
                        >
                          <div>
                            <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                              <Link2 className="h-3 w-3" strokeWidth={1.75} />
                              {t.internal.linkedCustomerTicket}
                            </div>
                            <div className="mt-0.5 font-medium text-zinc-950">
                              #{detail.linkedTicket.ticketNumber} ·{" "}
                              {detail.linkedTicket.subject}
                            </div>
                            <div className="mt-0.5 font-mono text-[11px] text-zinc-500">
                              {detail.linkedTicket.projectName} ·{" "}
                              {detail.linkedTicket.customerName ||
                                detail.linkedTicket.customerEmail}{" "}
                              ({detail.linkedTicket.messages.length}{" "}
                              {locale === "tr" ? "mesaj" : "messages"})
                            </div>
                          </div>
                          {showLinkedContext ? (
                            <ChevronUp
                              className="h-4 w-4 shrink-0 text-zinc-500"
                              strokeWidth={1.75}
                            />
                          ) : (
                            <ChevronDown
                              className="h-4 w-4 shrink-0 text-zinc-500"
                              strokeWidth={1.75}
                            />
                          )}
                        </button>

                        {showLinkedContext &&
                          detail.linkedTicket.messages.length > 0 && (
                            <div className="max-h-40 space-y-2 overflow-y-auto border-t border-zinc-200 bg-white p-2.5">
                              {detail.linkedTicket.messages.map((cm) => (
                                <div
                                  key={cm.id}
                                  className={`rounded border p-2.5 ${
                                    cm.isInternalNote
                                      ? "border-dashed border-zinc-400 bg-zinc-100"
                                      : cm.senderType === "customer"
                                        ? "border-zinc-200 bg-zinc-50"
                                        : "border-zinc-300 bg-white"
                                  }`}
                                >
                                  <div className="mb-1 flex items-center justify-between text-[10px] text-zinc-500">
                                    <span className="font-semibold text-zinc-800">
                                      {cm.senderName} (
                                      {cm.isInternalNote
                                        ? t.tickets.internalNote
                                        : cm.senderType === "customer"
                                          ? t.tickets.customer
                                          : t.tickets.agent}
                                      )
                                    </span>
                                    <span className="font-mono">
                                      {new Date(cm.createdAt).toLocaleString(
                                        dateLocale
                                      )}
                                    </span>
                                  </div>
                                  {cm.body && (
                                    <p className="whitespace-pre-wrap text-xs leading-relaxed text-zinc-800">
                                      {cm.body}
                                    </p>
                                  )}
                                  {renderAttachments(cm.attachments, false)}
                                </div>
                              ))}
                            </div>
                          )}
                      </div>
                    )}
                  </div>

                  <div
                    ref={threadScrollRef}
                    className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-zinc-50/70 p-4"
                  >
                    {thread.map((msg) => {
                      const isMine = msg.senderUserId === currentUser.id;
                      return (
                        <div
                          key={msg.id}
                          className={`rounded border p-3.5 ${
                            isMine
                              ? "border-zinc-900 bg-zinc-950 text-white"
                              : "border-zinc-200 bg-white text-zinc-950"
                          }`}
                        >
                          <div className="mb-1.5 flex items-center justify-between text-[11px]">
                            <div className="flex items-center gap-2 font-medium">
                              <span>{msg.senderName}</span>
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                                  isMine
                                    ? "bg-zinc-800 text-zinc-200"
                                    : "bg-zinc-100 text-zinc-600"
                                }`}
                              >
                                {t.roles[msg.senderRole] ?? msg.senderRole}
                              </span>
                            </div>
                            <span className="font-mono text-zinc-400">
                              {new Date(msg.createdAt).toLocaleString(
                                dateLocale
                              )}
                            </span>
                          </div>
                          {msg.body && (
                            <p className="whitespace-pre-wrap text-sm leading-relaxed">
                              {msg.body}
                            </p>
                          )}
                          {renderAttachments(msg.attachments, isMine)}
                        </div>
                      );
                    })}
                  </div>

                  {detail.status === "closed" ? (
                    <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-zinc-200 bg-zinc-50 p-3.5">
                      <div className="flex items-center gap-2 text-xs text-zinc-700">
                        <Archive
                          className="h-4 w-4 shrink-0 text-zinc-900"
                          strokeWidth={1.75}
                        />
                        <span>{t.internal.closedComposerNotice}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleUpdateStatus("open")}
                        className="inline-flex items-center gap-1.5 rounded bg-zinc-950 px-3.5 py-2 text-xs font-medium text-white hover:bg-zinc-800"
                      >
                        <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
                        {t.internal.actionReopen}
                      </button>
                    </div>
                  ) : (
                    <form
                      onSubmit={handleSendReply}
                      className="shrink-0 border-t border-zinc-200 bg-white p-3.5"
                    >
                      <textarea
                        ref={replyTextareaRef}
                        rows={2}
                        required={pendingFiles.length === 0}
                        value={replyBody}
                        onChange={(e) => setReplyBody(e.target.value)}
                        placeholder={t.internal.replyPlaceholder}
                        className="w-full resize-none rounded border border-zinc-300 bg-white p-2.5 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none"
                      />
                      {pendingFiles.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {pendingFiles.map((f) => (
                            <span
                              key={f.id}
                              className="inline-flex items-center gap-1.5 rounded border border-zinc-300 bg-zinc-50 px-2 py-1 font-mono text-[11px] text-zinc-800"
                            >
                              <Paperclip
                                className="h-3 w-3"
                                strokeWidth={1.75}
                              />
                              <span className="max-w-[160px] truncate">
                                {f.originalName}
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
                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          {canUpload && (
                            <>
                              <input
                                ref={fileInputRef}
                                type="file"
                                className="hidden"
                                accept={fileConfig?.allowedExtensions
                                  .map((ext) => `.${ext}`)
                                  .join(",")}
                                onChange={(e) => void handleFilePick(e)}
                              />
                              <button
                                type="button"
                                disabled={
                                  uploadingFile || pendingFiles.length >= 5
                                }
                                onClick={() => fileInputRef.current?.click()}
                                className="inline-flex items-center gap-1.5 rounded border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:border-zinc-950 hover:text-zinc-950 disabled:opacity-50"
                              >
                                <Paperclip
                                  className="h-3.5 w-3.5"
                                  strokeWidth={1.75}
                                />
                                {uploadingFile
                                  ? t.tickets.uploadingFile
                                  : t.tickets.attachFile}
                              </button>
                            </>
                          )}
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] text-zinc-500">
                            <Lock className="h-3 w-3" strokeWidth={1.75} />
                            {t.internal.internalOnlyBadge}
                          </span>
                        </div>
                        <button
                          type="submit"
                          disabled={
                            sendingReply ||
                            uploadingFile ||
                            (!replyBody.trim() && pendingFiles.length === 0)
                          }
                          className="inline-flex items-center gap-2 rounded bg-zinc-950 px-4 py-2 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
                        >
                          <Send className="h-3.5 w-3.5" strokeWidth={1.75} />
                          {t.internal.sendInternalReply}
                        </button>
                      </div>
                    </form>
                  )}
                </>
              )}
            </div>
          </div>
        </>
      ) : (
        /* Departments & Staff Management Tab */
        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto pr-1">
          {isAdmin && (
            <form
              onSubmit={handleCreateDepartment}
              className="border border-zinc-200 bg-white p-5"
            >
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-zinc-950">
                    {t.internal.createDeptTitle}
                  </h2>
                  <p className="text-xs text-zinc-500">
                    {t.internal.createDeptSub}
                  </p>
                </div>
                <div className="font-mono text-xs text-zinc-500">
                  {departments.length} /{" "}
                  {license?.limits.maxDepartments === null
                    ? t.common.unlimited
                    : (license?.limits.maxDepartments ?? 1)}{" "}
                  {t.internal.deptQuotaLabel}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <input
                  type="text"
                  required
                  value={deptName}
                  onChange={(e) => setDeptName(e.target.value)}
                  placeholder={t.internal.deptNamePlaceholder}
                  className="rounded border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
                />
                <input
                  type="text"
                  value={deptDesc}
                  onChange={(e) => setDeptDesc(e.target.value)}
                  placeholder={t.internal.deptDescPlaceholder}
                  className="rounded border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={creatingDept}
                  className="inline-flex items-center justify-center gap-2 rounded bg-zinc-950 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" strokeWidth={1.75} />
                  {t.internal.createDeptBtn}
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {departments.map((dept) => {
              const memberIds = new Set(dept.members.map((m) => m.id));
              const availableUsers = agents.filter((a) => !memberIds.has(a.id));
              return (
                <div
                  key={dept.id}
                  className="flex flex-col justify-between border border-zinc-200 bg-white p-5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 border-b border-zinc-100 pb-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <Building2
                            className="h-4 w-4 text-zinc-900"
                            strokeWidth={1.75}
                          />
                          <h3 className="text-sm font-semibold text-zinc-950">
                            {dept.name}
                          </h3>
                        </div>
                        {dept.description && (
                          <p className="mt-1 text-xs text-zinc-500">
                            {dept.description}
                          </p>
                        )}
                      </div>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteDepartment(dept.id)}
                          className="rounded border border-zinc-200 p-1.5 text-zinc-500 hover:border-zinc-950 hover:text-zinc-950"
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                        </button>
                      )}
                    </div>

                    <div className="mt-3 space-y-2">
                      {dept.members.length === 0 ? (
                        <p className="py-2 text-xs text-zinc-400">
                          {t.internal.noMembers}
                        </p>
                      ) : (
                        dept.members.map((m) => (
                          <div
                            key={m.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded border border-zinc-100 bg-zinc-50 px-3 py-2 text-xs"
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <Users
                                className="h-3.5 w-3.5 text-zinc-400"
                                strokeWidth={1.75}
                              />
                              <span className="font-medium text-zinc-900">
                                {m.name}
                              </span>
                              <RoleBadge role={m.role} compact />
                            </div>
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleRemoveMember(dept.id, m.id)
                                }
                                className="text-zinc-400 hover:text-zinc-950"
                              >
                                <X className="h-3.5 w-3.5" strokeWidth={1.75} />
                              </button>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {isAdmin && availableUsers.length > 0 && (
                    <div className="mt-4 flex gap-2 border-t border-zinc-100 pt-3">
                      <MonoSelect
                        value={assignPick[dept.id] ?? ""}
                        onChange={(val) =>
                          setAssignPick((prev) => ({
                            ...prev,
                            [dept.id]: val,
                          }))
                        }
                        placeholder={t.internal.assignStaffPlaceholder}
                        className="flex-1"
                        options={availableUsers.map((u) => ({
                          value: u.id,
                          label: `${u.name} — ${t.roles[u.role] ?? u.role}`,
                        }))}
                      />
                      <button
                        type="button"
                        disabled={!assignPick[dept.id]}
                        onClick={() => void handleAssignMember(dept.id)}
                        className="inline-flex items-center gap-1 rounded bg-zinc-950 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-40"
                      >
                        <UserPlus className="h-3.5 w-3.5" strokeWidth={1.75} />
                        {t.internal.assignBtn}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <FileInspectorModal
        attachment={inspectingFile}
        onClose={() => setInspectingFile(null)}
      />
    </div>
  );
}
