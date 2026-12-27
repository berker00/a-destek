import {
  WIDGET_DICTIONARY,
  normalizeLocale,
  type WidgetLocale,
} from "./i18n.js";
import { ICONS, WIDGET_STYLES } from "./styles.js";

export interface ADestekCustomer {
  email?: string;
  name?: string;
  externalId?: string;
  identityHash?: string;
  metadata?: Record<string, unknown>;
}

export interface ADestekInitConfig {
  apiUrl: string;
  projectKey: string;
  locale?: WidgetLocale;
  position?: "bottom-right" | "bottom-left";
  mode?: "floating" | "inline";
  mount?: string | HTMLElement;
  customer?: ADestekCustomer;
}

interface RemoteProjectConfig {
  name: string;
  widgetPosition: "bottom-right" | "bottom-left";
  widgetLocale: WidgetLocale;
  widgetTitle: string;
  widgetGreeting: string;
  hideBranding: boolean;
  customCss: string | null;
  liveTypingPreview?: boolean;
  ipBanned?: boolean;
  inactivityTimeoutMinutes?: number;
  welcomeBot?: {
    enabled: boolean;
    botName: string;
    messageTr: string;
    messageEn: string;
  };
  fileSharing?: {
    enabled: boolean;
    maxFileSizeMb: number;
    allowedExtensions: string[];
  };
}

interface PublicAttachment {
  id: string;
  originalName: string;
  extension: string;
  mimeType: string;
  sizeBytes: number;
}

interface PublicTicket {
  id: string;
  ticketNumber: number;
  publicCode?: string;
  subject: string;
  status: string;
  priority: string;
  closedReason?: string | null;
  lastCustomerActivityAt?: string;
  updatedAt: string;
  customerEmail?: string;
  customerName?: string | null;
}

type WidgetInspection =
  | { kind: "image" }
  | { kind: "pdf" }
  | { kind: "text"; content: string; truncated: boolean }
  | { kind: "json"; content: string; truncated: boolean }
  | {
      kind: "table";
      headers: string[];
      rows: string[][];
      totalRows: number;
      truncated: boolean;
    }
  | { kind: "document"; paragraphs: string[]; truncated: boolean }
  | {
      kind: "archive";
      entries: Array<{
        name: string;
        compressedSize: number;
        uncompressedSize: number;
        isDirectory: boolean;
      }>;
      totalEntries: number;
      truncated: boolean;
    };

interface PublicMessage {
  id: string;
  senderType: string;
  senderName: string;
  body: string;
  createdAt: string;
  attachments?: PublicAttachment[];
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function isImageExtension(ext: string): boolean {
  return ["png", "jpg", "jpeg", "webp", "gif"].includes(ext.toLowerCase());
}

const DEFAULT_TITLES = new Set(["Support", "Destek"]);
const DEFAULT_GREETINGS = new Set([
  "Submit a ticket and our support team will respond shortly.",
  "Destek talebinizi iletin, ekibimiz en kısa sürede yanıtlasın.",
]);

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

class ADestekWidgetElement extends HTMLElement {
  private shadow: ShadowRoot;
  private config: ADestekInitConfig | null = null;
  private locale: WidgetLocale = "tr";
  private userLockedLocale = false;
  private remote: RemoteProjectConfig = {
    name: "A-Destek",
    widgetPosition: "bottom-right",
    widgetLocale: "tr",
    widgetTitle: "Destek",
    widgetGreeting:
      "Destek talebinizi iletin, ekibimiz en kısa sürede yanıtlasın.",
    hideBranding: false,
    customCss: null,
    liveTypingPreview: false,
    ipBanned: false,
    inactivityTimeoutMinutes: 5,
    fileSharing: {
      enabled: false,
      maxFileSizeMb: 5,
      allowedExtensions: [],
    },
  };
  private isOpen = false;
  private checkingSession = false;
  private ipBanned = false;
  private email = "";
  private customerName = "";
  private activeTicket: PublicTicket | null = null;
  private activeMessages: PublicMessage[] = [];
  private agentTypingName: string | null = null;
  private ticketStream: EventSource | null = null;
  private pendingAttachments: PublicAttachment[] = [];
  private uploading = false;
  private lightbox: {
    id: string;
    previewUrl: string;
    downloadUrl: string;
    name: string;
    extension: string;
    size: string;
    loading: boolean;
    error: string | null;
    inspection: WidgetInspection | null;
  } | null = null;
  private notice: string | null = null;
  private busy = false;
  private copiedTicketId = false;
  private serverClockOffsetMs = 0;
  private countdownTimer: ReturnType<typeof setInterval> | null = null;
  private timeoutRecheckScheduled = false;
  private readonly sessionId: string;
  private typingTimer: ReturnType<typeof setTimeout> | null = null;
  private lastTypingSentAt = 0;

  constructor() {
    super();
    this.shadow = this.attachShadow({ mode: "open" });
    this.sessionId =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `ad_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  }

  public configure(cfg: ADestekInitConfig) {
    this.config = cfg;
    if (cfg.locale) {
      this.locale = cfg.locale;
      this.userLockedLocale = true;
    } else {
      try {
        const stored = normalizeLocale(
          window.localStorage.getItem("adestek_widget_locale")
        );
        if (stored) {
          this.locale = stored;
          this.userLockedLocale = true;
        }
      } catch {
        // ignore storage errors
      }
    }

    if (cfg.customer?.email) {
      this.email = cfg.customer.email;
    }
    if (cfg.customer?.name) {
      this.customerName = cfg.customer.name;
    }

    if (cfg.mode === "inline") {
      this.isOpen = true;
      void this.bootstrapSession();
    } else {
      void this.fetchRemoteConfig();
    }
    this.render();
  }

  public setLocale(locale: WidgetLocale) {
    this.locale = locale;
    this.userLockedLocale = true;
    try {
      window.localStorage.setItem("adestek_widget_locale", locale);
    } catch {
      // ignore
    }
    this.render();
  }

  public open() {
    this.isOpen = true;
    this.render();
    void this.bootstrapSession();
  }

  public disconnectedCallback() {
    this.disconnectTicketStream();
    this.stopCountdownTimer();
  }

  public close() {
    if (this.config?.mode === "inline") return;
    this.clearLiveTyping(this.activeTicket?.id ?? null);
    this.disconnectTicketStream();
    this.stopCountdownTimer();
    this.isOpen = false;
    this.render();
  }

  private syncServerClock(serverNow?: string) {
    if (!serverNow) return;
    const parsed = Date.parse(serverNow);
    if (!Number.isNaN(parsed)) {
      this.serverClockOffsetMs = parsed - Date.now();
    }
  }

  private stopCountdownTimer() {
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
      this.countdownTimer = null;
    }
    this.timeoutRecheckScheduled = false;
  }

  private getRemainingInactivitySeconds(): number | null {
    if (!this.activeTicket) return null;
    if (
      this.activeTicket.status === "closed" ||
      this.activeTicket.status === "resolved"
    ) {
      return null;
    }
    const lastStr =
      this.activeTicket.lastCustomerActivityAt ?? this.activeTicket.updatedAt;
    const lastMs = Date.parse(lastStr);
    if (Number.isNaN(lastMs)) return null;
    const totalTimeoutMs =
      (this.remote.inactivityTimeoutMinutes ?? 5) * 60 * 1000;
    const estimatedServerNow = Date.now() + this.serverClockOffsetMs;
    const remainingMs = lastMs + totalTimeoutMs - estimatedServerNow;
    return Math.max(0, Math.ceil(remainingMs / 1000));
  }

  private renderCountdownMarkup(): string {
    const remaining = this.getRemainingInactivitySeconds();
    // Show countdown only after 4 minutes of inactivity (<= 60 seconds remaining)
    if (remaining === null || remaining > 60) return "";
    const mins = String(Math.floor(remaining / 60)).padStart(2, "0");
    const secs = String(remaining % 60).padStart(2, "0");
    const s = this.t();
    return `
      <div class="ad-countdown-banner">
        ${ICONS.clock}
        <span>${escapeHtml(s.countdownWarningPrefix)} <span class="ad-countdown-timer">${mins}:${secs}</span> ${escapeHtml(s.countdownWarningSuffix)}</span>
      </div>
    `;
  }

  private updateCountdownSlot() {
    const slot = this.shadow.querySelector("#ad-countdown-slot");
    if (!slot) return;
    const markup = this.renderCountdownMarkup();
    if (slot.innerHTML !== markup) {
      slot.innerHTML = markup;
    }
    const remaining = this.getRemainingInactivitySeconds();
    if (remaining === 0 && !this.timeoutRecheckScheduled && this.activeTicket) {
      this.timeoutRecheckScheduled = true;
      setTimeout(() => {
        if (
          this.activeTicket &&
          this.activeTicket.status !== "closed" &&
          this.activeTicket.status !== "resolved"
        ) {
          void this.loadActiveIpTicket().then(() => {
            if (!this.activeTicket) {
              this.render();
            }
          });
        }
      }, 3500);
    }
  }

  private startCountdownTimer() {
    this.stopCountdownTimer();
    if (
      !this.activeTicket ||
      this.activeTicket.status === "closed" ||
      this.activeTicket.status === "resolved"
    ) {
      return;
    }
    this.updateCountdownSlot();
    this.countdownTimer = setInterval(() => {
      this.updateCountdownSlot();
    }, 1000);
  }

  private t() {
    return WIDGET_DICTIONARY[this.locale];
  }

  private async bootstrapSession() {
    this.checkingSession = true;
    this.notice = null;
    this.render();
    await this.fetchRemoteConfig();
    if (!this.ipBanned) {
      await this.loadActiveIpTicket();
    }
    this.checkingSession = false;
    this.render();
    this.scrollMessagesToBottom();
    this.focusReplyBox();
  }

  private disconnectTicketStream() {
    if (this.ticketStream) {
      this.ticketStream.close();
      this.ticketStream = null;
    }
    this.agentTypingName = null;
  }

  private connectTicketStream(ticketId: string) {
    this.disconnectTicketStream();
    if (!this.config) return;

    const qs = new URLSearchParams({
      apiKey: this.config.projectKey,
    });
    const url = `${this.config.apiUrl.replace(/\/$/, "")}/v1/public/tickets/${encodeURIComponent(ticketId)}/stream?${qs.toString()}`;
    const es = new EventSource(url);
    this.ticketStream = es;

    es.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data) as
          | { type: "agent_typing"; isTyping: boolean; agentName: string }
          | { type: "new_message"; message: PublicMessage }
          | { type: "ticket_status"; status: string; reason?: string };

        if (data.type === "agent_typing") {
          this.agentTypingName = data.isTyping ? data.agentName : null;
          this.patchLiveThreadDom(true);
        } else if (data.type === "new_message") {
          const exists = this.activeMessages.some(
            (m) => m.id === data.message.id
          );
          if (!exists) {
            this.activeMessages = [...this.activeMessages, data.message];
          }
          if (data.message.senderType === "agent") {
            this.agentTypingName = null;
          }
          this.patchLiveThreadDom(true);
        } else if (data.type === "ticket_status" && this.activeTicket) {
          const wasClosed =
            this.activeTicket.status === "closed" ||
            this.activeTicket.status === "resolved";
          const nowClosed =
            data.status === "closed" || data.status === "resolved";
          this.activeTicket = {
            ...this.activeTicket,
            status: data.status,
            closedReason: data.reason ?? this.activeTicket.closedReason ?? null,
          };
          if (wasClosed !== nowClosed) {
            this.agentTypingName = null;
            if (nowClosed) {
              this.disconnectTicketStream();
              this.stopCountdownTimer();
            }
            this.render();
            this.scrollMessagesToBottom();
          } else {
            this.patchLiveThreadDom(false);
          }
        }
      } catch {
        // ignore malformed frame
      }
    };
  }

  private scrollMessagesToBottom() {
    requestAnimationFrame(() => {
      const box = this.shadow.querySelector(".ad-messages-scroll");
      if (box) {
        box.scrollTop = box.scrollHeight;
      }
    });
  }

  private focusReplyBox() {
    requestAnimationFrame(() => {
      const ta = this.shadow.querySelector(
        'form[data-form="reply"] textarea[name="body"]'
      ) as HTMLTextAreaElement | null;
      ta?.focus({ preventScroll: true });
    });
  }

  private pushLiveTyping(
    payload: {
      ticketId: string | null;
      customerEmail?: string;
      customerName?: string;
      subject?: string;
      draftText: string;
      isTyping: boolean;
    },
    immediate = false
  ) {
    if (!this.config || !this.remote.liveTypingPreview || this.ipBanned) return;
    const sendNow = () => {
      if (!this.config) return;
      this.lastTypingSentAt = Date.now();
      const url = `${this.config.apiUrl.replace(/\/$/, "")}/v1/public/live-typing`;
      void fetch(url, {
        method: "POST",
        keepalive: !payload.isTyping,
        headers: {
          "Content-Type": "application/json",
          "X-ADestek-Key": this.config.projectKey,
        },
        body: JSON.stringify({
          sessionId: this.sessionId,
          ...payload,
        }),
      }).catch(() => {});
    };

    if (this.typingTimer) {
      clearTimeout(this.typingTimer);
      this.typingTimer = null;
    }

    if (immediate || !payload.isTyping) {
      sendNow();
      return;
    }

    const elapsed = Date.now() - this.lastTypingSentAt;
    if (elapsed >= 90) {
      sendNow();
    } else {
      this.typingTimer = setTimeout(sendNow, 90 - elapsed);
    }
  }

  private clearLiveTyping(ticketId: string | null) {
    this.pushLiveTyping(
      {
        ticketId,
        draftText: "",
        isTyping: false,
      },
      true
    );
  }

  private async api<T>(path: string, init?: RequestInit): Promise<T> {
    if (!this.config) throw new Error("Widget not configured.");
    const url = `${this.config.apiUrl.replace(/\/$/, "")}${path}`;
    const res = await fetch(url, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        "X-ADestek-Key": this.config.projectKey,
        ...(init?.headers ?? {}),
      },
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 403 && data.error === "IP_BANNED") {
      this.ipBanned = true;
      this.disconnectTicketStream();
      this.render();
      throw new Error(this.t().ipBannedDesc);
    }
    if (!res.ok) {
      const err = new Error(
        data.message ?? `Request failed (${res.status})`
      ) as Error & { code?: string };
      err.code = data.error;
      throw err;
    }
    return data as T;
  }

  private async fetchRemoteConfig() {
    try {
      const res = await this.api<{ project: RemoteProjectConfig }>(
        "/v1/public/config"
      );
      this.remote = res.project;
      this.ipBanned = Boolean(res.project.ipBanned);
      const remoteLocale = normalizeLocale(res.project.widgetLocale);
      if (!this.userLockedLocale && remoteLocale) {
        this.locale = remoteLocale;
      }
    } catch {
      // keep defaults
    }
  }

  private async loadActiveIpTicket() {
    try {
      const res = await this.api<{
        ticket: PublicTicket | null;
        messages: PublicMessage[];
        serverNow?: string;
        inactivityTimeoutMinutes?: number;
      }>("/v1/public/active-ticket");
      this.syncServerClock(res.serverNow);
      if (typeof res.inactivityTimeoutMinutes === "number") {
        this.remote.inactivityTimeoutMinutes = res.inactivityTimeoutMinutes;
      }
      if (res.ticket) {
        this.activeTicket = res.ticket;
        this.activeMessages = res.messages;
        if (res.ticket.customerEmail) this.email = res.ticket.customerEmail;
        if (res.ticket.customerName)
          this.customerName = res.ticket.customerName;
        this.connectTicketStream(res.ticket.id);
        this.startCountdownTimer();
      } else {
        this.activeTicket = null;
        this.activeMessages = [];
        this.disconnectTicketStream();
        this.stopCountdownTimer();
      }
    } catch {
      // handled in api() if IP banned
    }
  }

  private getPublicAttachmentUrl(id: string, download = false): string {
    if (!this.config) return "#";
    const qs = new URLSearchParams({
      apiKey: this.config.projectKey,
    });
    if (download) qs.set("download", "1");
    return `${this.config.apiUrl.replace(/\/$/, "")}/v1/public/attachments/${encodeURIComponent(id)}?${qs.toString()}`;
  }

  private async uploadFile(file: File): Promise<void> {
    if (!this.config) return;
    this.uploading = true;
    this.notice = null;
    this.renderUploadArea();
    try {
      const fd = new FormData();
      fd.append("file", file);
      const url = `${this.config.apiUrl.replace(/\/$/, "")}/v1/public/uploads`;
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "X-ADestek-Key": this.config.projectKey,
        },
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 403 && data.error === "IP_BANNED") {
        this.ipBanned = true;
        this.render();
        return;
      }
      if (!res.ok) {
        throw new Error(data.message ?? this.t().errUpload);
      }
      const att = (data as { attachment: PublicAttachment }).attachment;
      this.pendingAttachments = [...this.pendingAttachments, att];
    } catch (err) {
      this.notice = err instanceof Error ? err.message : this.t().errUpload;
    } finally {
      this.uploading = false;
      this.renderUploadArea();
    }
  }

  private renderPendingChipsMarkup(): string {
    if (this.pendingAttachments.length === 0) return "";
    return `
      <div class="ad-chips">
        ${this.pendingAttachments
          .map(
            (a) => `
          <span class="ad-chip">
            ${ICONS.paperclip}
            <span>${escapeHtml(a.originalName)}</span>
            <button type="button" data-remove-att="${escapeHtml(a.id)}" aria-label="Remove">${ICONS.close}</button>
          </span>
        `
          )
          .join("")}
      </div>
    `;
  }

  private renderUploadControlsMarkup(): string {
    const fs = this.remote.fileSharing;
    if (!fs || !fs.enabled) return "";
    const s = this.t();
    const accept = fs.allowedExtensions.map((e) => `.${e}`).join(",");
    return `
      <div class="ad-upload-row">
        <input type="file" data-file-input style="display:none;" accept="${escapeHtml(accept)}" />
        <button type="button" class="ad-upload-btn" data-action="pick-file" ${this.uploading || this.pendingAttachments.length >= 5 ? "disabled" : ""}>
          ${ICONS.paperclip} ${escapeHtml(this.uploading ? s.uploadingFile : s.attachFile)}
        </button>
        <span class="ad-upload-hint">Max ${fs.maxFileSizeMb} MB</span>
      </div>
      ${this.renderPendingChipsMarkup()}
    `;
  }

  private renderUploadArea() {
    const noticeEl = this.shadow.querySelector("#ad-notice-slot");
    if (noticeEl) {
      noticeEl.innerHTML = this.notice
        ? `<div class="ad-alert">${escapeHtml(this.notice)}</div>`
        : "";
    }
    const slot = this.shadow.querySelector("#ad-upload-slot");
    if (slot) {
      slot.innerHTML = this.renderUploadControlsMarkup();
      this.bindUploadEvents();
    }
  }

  private async openFileInspector(att: PublicAttachment) {
    const previewUrl = this.getPublicAttachmentUrl(att.id, false);
    const downloadUrl = this.getPublicAttachmentUrl(att.id, true);
    this.lightbox = {
      id: att.id,
      previewUrl,
      downloadUrl,
      name: att.originalName,
      extension: att.extension,
      size: formatBytes(att.sizeBytes),
      loading: true,
      error: null,
      inspection: null,
    };
    this.renderLightboxOverlay();

    try {
      const res = await this.api<{ inspection: WidgetInspection }>(
        `/v1/public/attachments/${encodeURIComponent(att.id)}/inspect`
      );
      if (this.lightbox && this.lightbox.id === att.id) {
        this.lightbox = {
          ...this.lightbox,
          loading: false,
          inspection: res.inspection,
        };
        this.renderLightboxOverlay();
      }
    } catch (err) {
      if (this.lightbox && this.lightbox.id === att.id) {
        this.lightbox = {
          ...this.lightbox,
          loading: false,
          error: err instanceof Error ? err.message : "Inspection failed.",
        };
        this.renderLightboxOverlay();
      }
    }
  }

  private closeLightbox() {
    this.lightbox = null;
    this.renderLightboxOverlay();
  }

  private renderLightboxBodyMarkup(): string {
    const lb = this.lightbox;
    if (!lb) return "";
    if (lb.loading) {
      const txt =
        this.locale === "tr"
          ? "Dosya güvenli biçimde inceleniyor..."
          : "Inspecting file safely...";
      return `<div style="color:#d4d4d8;font-family:monospace;font-size:12px;">${escapeHtml(txt)}</div>`;
    }
    if (lb.error) {
      return `<div style="color:#f4f4f5;font-size:12px;">${escapeHtml(lb.error)}</div>`;
    }
    const ins = lb.inspection;
    if (!ins) return "";

    if (ins.kind === "image") {
      return `<img src="${escapeHtml(lb.previewUrl)}" alt="${escapeHtml(lb.name)}" data-stop-prop />`;
    }
    if (ins.kind === "pdf") {
      return `<iframe class="ad-lightbox-pdf" src="${escapeHtml(lb.previewUrl)}" title="${escapeHtml(lb.name)}" data-stop-prop></iframe>`;
    }
    if (ins.kind === "text" || ins.kind === "json") {
      return `<div class="ad-lightbox-box" data-stop-prop><pre class="ad-lightbox-pre">${escapeHtml(ins.content)}</pre></div>`;
    }
    if (ins.kind === "document") {
      const body =
        ins.paragraphs.length === 0
          ? `<p style="color:#71717a;">${this.locale === "tr" ? "Belgede metin bulunamadı." : "No readable text found."}</p>`
          : ins.paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join("");
      return `<div class="ad-lightbox-box ad-lightbox-doc" data-stop-prop>${body}</div>`;
    }
    if (ins.kind === "table") {
      const ths = ins.headers
        .map((h, i) => `<th>${escapeHtml(h || `Col ${i + 1}`)}</th>`)
        .join("");
      const trs = ins.rows
        .map(
          (r) =>
            `<tr>${r.map((c) => `<td>${escapeHtml(c)}</td>`).join("")}</tr>`
        )
        .join("");
      return `<div class="ad-lightbox-box" data-stop-prop><table class="ad-lightbox-table"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table></div>`;
    }
    if (ins.kind === "archive") {
      const rows = ins.entries
        .map(
          (e) =>
            `<tr><td>${escapeHtml(e.name)}</td><td>${e.isDirectory ? "DIR" : escapeHtml(formatBytes(e.uncompressedSize))}</td></tr>`
        )
        .join("");
      const nameCol = this.locale === "tr" ? "Arşiv Dosyası" : "Archive Entry";
      const sizeCol = this.locale === "tr" ? "Boyut" : "Size";
      return `<div class="ad-lightbox-box" data-stop-prop><table class="ad-lightbox-table"><thead><tr><th>${nameCol}</th><th>${sizeCol}</th></tr></thead><tbody>${rows}</tbody></table></div>`;
    }
    return "";
  }

  private renderLightboxMarkup(): string {
    if (!this.lightbox) return "";
    const dlLabel = this.locale === "tr" ? "İndir" : "Download";
    return `
      <div class="ad-lightbox" data-action="lightbox-backdrop">
        <div class="ad-lightbox-bar" data-stop-prop>
          <div class="ad-lightbox-meta">
            <span style="padding:2px 6px;border:1px solid #3f3f46;border-radius:3px;text-transform:uppercase;font-size:10px;">.${escapeHtml(this.lightbox.extension)}</span>
            <span>${escapeHtml(this.lightbox.name)}</span>
            <span style="color:#a1a1aa;">${escapeHtml(this.lightbox.size)}</span>
          </div>
          <div class="ad-lightbox-actions">
            <a class="ad-lightbox-dl" href="${escapeHtml(this.lightbox.downloadUrl)}">
              ${ICONS.download} ${escapeHtml(dlLabel)}
            </a>
            <button type="button" class="ad-icon-btn" data-action="lightbox-close" aria-label="Close">
              ${ICONS.close}
            </button>
          </div>
        </div>
        <div class="ad-lightbox-stage">
          ${this.renderLightboxBodyMarkup()}
        </div>
      </div>
    `;
  }

  private renderLightboxOverlay() {
    const slot = this.shadow.querySelector("#ad-lightbox-slot");
    if (!slot) return;
    slot.innerHTML = this.renderLightboxMarkup();
    this.bindLightboxEvents();
  }

  private bindLightboxEvents() {
    const backdrop = this.shadow.querySelector(
      '[data-action="lightbox-backdrop"]'
    );
    backdrop?.addEventListener("click", () => this.closeLightbox());

    this.shadow.querySelectorAll("[data-stop-prop]").forEach((el) => {
      el.addEventListener("click", (e) => e.stopPropagation());
    });

    const closeBtn = this.shadow.querySelector(
      '[data-action="lightbox-close"]'
    );
    closeBtn?.addEventListener("click", () => this.closeLightbox());
  }

  private bindImagePreviewTriggers() {
    this.shadow.querySelectorAll("[data-inspect-att-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-inspect-att-id");
        if (!id) return;
        for (const msg of this.activeMessages) {
          const found = msg.attachments?.find((a) => a.id === id);
          if (found) {
            void this.openFileInspector(found);
            return;
          }
        }
      });
    });
  }

  private renderMessagesMarkup(): string {
    const dateLocale = this.locale === "tr" ? "tr-TR" : "en-US";
    return this.activeMessages
      .map((m) => {
        const attsHtml =
          m.attachments && m.attachments.length > 0
            ? `<div class="ad-attachments">${m.attachments
                .map((a) => {
                  const previewUrl = this.getPublicAttachmentUrl(a.id, false);
                  const downloadUrl = this.getPublicAttachmentUrl(a.id, true);
                  const sizeStr = formatBytes(a.sizeBytes);
                  const imgHtml = isImageExtension(a.extension)
                    ? `<button type="button" class="ad-att-img-btn" data-inspect-att-id="${escapeHtml(a.id)}"><img class="ad-att-img" src="${escapeHtml(previewUrl)}" alt="${escapeHtml(a.originalName)}" /></button>`
                    : "";
                  return `
                    <div class="ad-att-card">
                      ${imgHtml}
                      <div class="ad-att-row">
                        <button type="button" class="ad-att-inspect-btn" data-inspect-att-id="${escapeHtml(a.id)}">
                          ${ICONS.fileText}
                          <span class="ad-att-name">${escapeHtml(a.originalName)}</span>
                          <span>${escapeHtml(sizeStr)}</span>
                          ${ICONS.eye}
                        </button>
                        <a class="ad-att-dl-icon" href="${escapeHtml(downloadUrl)}" aria-label="Download">
                          ${ICONS.download}
                        </a>
                      </div>
                    </div>
                  `;
                })
                .join("")}</div>`
            : "";

        const cls =
          m.senderType === "customer"
            ? "customer"
            : m.senderType === "system"
              ? "system"
              : m.senderType === "bot"
                ? "bot"
                : "agent";

        const senderLabelHtml =
          m.senderType === "bot"
            ? `<span class="ad-bot-sender">${ICONS.bot}<span>${escapeHtml(m.senderName)}</span><span class="ad-bot-pill">BOT</span></span>`
            : `<span>${escapeHtml(m.senderName)}</span>`;

        const headHtml =
          m.senderType === "system"
            ? ""
            : `<div class="ad-msg-head">${senderLabelHtml}<span>${escapeHtml(new Date(m.createdAt).toLocaleString(dateLocale))}</span></div>`;
        const bodyHtml = m.body
          ? `<div class="ad-msg-body">${escapeHtml(m.body)}</div>`
          : "";

        return `<div class="ad-msg ${cls}">${headHtml}${bodyHtml}${attsHtml}</div>`;
      })
      .join("");
  }

  private renderTypingMarkup(): string {
    if (!this.agentTypingName) return "";
    const s = this.t();
    const name = this.agentTypingName || s.supportAgentFallback;
    return `
      <div class="ad-typing-bar">
        <span class="ad-dots"><span></span><span></span><span></span></span>
        <span>${escapeHtml(name)} ${escapeHtml(s.agentTyping)}</span>
      </div>
    `;
  }

  private patchLiveThreadDom(scrollToBottom = false) {
    const msgsEl = this.shadow.querySelector("#ad-messages-container");
    if (msgsEl) {
      msgsEl.innerHTML = this.renderMessagesMarkup();
      this.bindImagePreviewTriggers();
    }
    const typingEl = this.shadow.querySelector("#ad-agent-typing");
    if (typingEl) {
      typingEl.innerHTML = this.renderTypingMarkup();
    }
    const statusEl = this.shadow.querySelector("#ad-ticket-status");
    if (statusEl && this.activeTicket) {
      const s = this.t();
      statusEl.textContent =
        s.statuses[this.activeTicket.status] ?? this.activeTicket.status;
    }
    if (scrollToBottom) {
      this.scrollMessagesToBottom();
    }
  }

  private render() {
    const s = this.t();
    const position =
      this.config?.position ?? this.remote.widgetPosition ?? "bottom-right";
    const isLeft = position === "bottom-left";
    const isInline = this.config?.mode === "inline";

    const displayTitle = DEFAULT_TITLES.has(this.remote.widgetTitle)
      ? s.defaultTitle
      : this.remote.widgetTitle;
    const displayGreeting = DEFAULT_GREETINGS.has(this.remote.widgetGreeting)
      ? s.defaultGreeting
      : this.remote.widgetGreeting;

    const safeCustomCss = this.remote.customCss
      ? this.remote.customCss
          .replace(/<\/\s*style/gi, "")
          .replace(/<\s*script/gi, "")
          .replace(/@import\b[^;]*;?/gi, "")
          .replace(/expression\s*\(/gi, "")
          .replace(/javascript\s*:/gi, "")
      : "";
    const customCssBlock = safeCustomCss
      ? `<style>${safeCustomCss}</style>`
      : "";

    let contentHtml = "";

    if (this.ipBanned) {
      contentHtml = `
        <div class="ad-body">
          <div class="ad-banned-box">
            ${ICONS.ban}
            <div class="ad-banned-title">${escapeHtml(s.ipBannedTitle)}</div>
            <p class="ad-banned-desc">${escapeHtml(s.ipBannedDesc)}</p>
          </div>
        </div>
      `;
    } else if (this.checkingSession && !this.activeTicket) {
      contentHtml = `
        <div class="ad-body">
          <div class="ad-empty">${escapeHtml(s.loadingSession)}</div>
        </div>
      `;
    } else if (this.activeTicket) {
      const statusLabel =
        s.statuses[this.activeTicket.status] ?? this.activeTicket.status;
      const isTicketClosed =
        this.activeTicket.status === "closed" ||
        this.activeTicket.status === "resolved";
      const isTimedOut = this.activeTicket.closedReason === "timeout";

      const dockHtml = isTicketClosed
        ? `
          <div class="ad-reply-dock">
            <div class="ad-closed-box" style="margin-top:0;">
              <div class="ad-closed-head">
                ${ICONS.archive}
                <span>${escapeHtml(isTimedOut ? s.ticketTimedOutTitle : s.ticketClosedTitle)}</span>
              </div>
              <p class="ad-closed-desc">${escapeHtml(isTimedOut ? s.ticketTimedOutDesc : s.ticketClosedDesc)}</p>
              <button type="button" class="ad-btn" data-action="start-new-ticket">
                ${ICONS.plus} ${escapeHtml(s.openNewTicketCta)}
              </button>
            </div>
          </div>
        `
        : `
          <div class="ad-reply-dock">
            <div id="ad-notice-slot">${this.notice ? `<div class="ad-alert">${escapeHtml(this.notice)}</div>` : ""}</div>
            <form data-form="reply">
              <div class="ad-field" style="margin-bottom:8px;">
                <textarea name="body" class="ad-textarea" placeholder="${escapeHtml(s.replyPlaceholder)}"></textarea>
              </div>
              <div id="ad-upload-slot">${this.renderUploadControlsMarkup()}</div>
              <button type="submit" class="ad-btn" ${this.busy ? "disabled" : ""}>
                ${ICONS.send} ${escapeHtml(this.busy ? s.sending : s.sendReply)}
              </button>
            </form>
          </div>
        `;

      const ticketCode =
        this.activeTicket.publicCode ??
        this.activeTicket.id.slice(0, 8).toUpperCase();

      contentHtml = `
        <div class="ad-thread-shell">
          <div class="ad-thread-head">
            <div class="ad-ticket-meta">
              <div class="ad-ticket-id-wrap">
                <span class="ad-ticket-id-code">${escapeHtml(ticketCode)}</span>
                <button type="button" class="ad-copy-btn" data-action="copy-ticket-id">
                  ${this.copiedTicketId ? ICONS.check : ICONS.copy}
                  <span>${escapeHtml(this.copiedTicketId ? s.copiedId : s.copyId)}</span>
                </button>
              </div>
              <span id="ad-ticket-status" class="ad-badge">${escapeHtml(statusLabel)}</span>
            </div>
            <div class="ad-ticket-subject">${escapeHtml(this.activeTicket.subject)}</div>
            <div class="ad-thread-hint">${escapeHtml(s.saveTicketIdHint)}</div>
          </div>
          <div class="ad-messages-scroll">
            <div id="ad-messages-container">${this.renderMessagesMarkup()}</div>
            <div id="ad-agent-typing">${this.renderTypingMarkup()}</div>
          </div>
          <div id="ad-countdown-slot">${this.renderCountdownMarkup()}</div>
          ${dockHtml}
        </div>
      `;
    } else {
      const botCfg = this.remote.welcomeBot;
      const botGreetingText = botCfg?.enabled
        ? (
            (this.locale === "en" ? botCfg.messageEn : botCfg.messageTr) ||
            (this.locale === "en" ? botCfg.messageTr : botCfg.messageEn)
          ).trim()
        : "";
      const welcomeIntroHtml = botGreetingText
        ? `
          <div class="ad-welcome-bot-card">
            <div class="ad-welcome-bot-head">
              ${ICONS.bot}
              <span>${escapeHtml(botCfg?.botName || "A-Destek Bot")}</span>
              <span class="ad-bot-pill">BOT</span>
            </div>
            <div class="ad-welcome-bot-body">${escapeHtml(botGreetingText)}</div>
          </div>
        `
        : `
          <p style="margin:0 0 14px;font-size:12px;color:#52525b;line-height:1.45;">
            ${escapeHtml(displayGreeting)}
          </p>
        `;

      contentHtml = `
        <div class="ad-body">
          <div id="ad-notice-slot">${this.notice ? `<div class="ad-alert">${escapeHtml(this.notice)}</div>` : ""}</div>
          ${welcomeIntroHtml}
          <form data-form="create">
            <div class="ad-field">
              <label class="ad-label">${escapeHtml(s.emailLabel)}</label>
              <input name="email" type="email" required class="ad-input" value="${escapeHtml(this.email)}" placeholder="${escapeHtml(s.emailPlaceholder)}" ${this.config?.customer?.email ? "readonly" : ""} />
            </div>
            <div class="ad-field">
              <label class="ad-label">${escapeHtml(s.nameLabel)}</label>
              <input name="name" type="text" class="ad-input" value="${escapeHtml(this.customerName)}" placeholder="${escapeHtml(s.namePlaceholder)}" />
            </div>
            <div class="ad-field">
              <label class="ad-label">${escapeHtml(s.subjectLabel)}</label>
              <input name="subject" type="text" required minlength="3" class="ad-input" placeholder="${escapeHtml(s.subjectPlaceholder)}" />
            </div>
            <div class="ad-field">
              <label class="ad-label">${escapeHtml(s.priorityLabel)}</label>
              <select name="priority" class="ad-select">
                <option value="normal" selected>${escapeHtml(s.priorities.normal)}</option>
                <option value="low">${escapeHtml(s.priorities.low)}</option>
                <option value="high">${escapeHtml(s.priorities.high)}</option>
                <option value="urgent">${escapeHtml(s.priorities.urgent)}</option>
              </select>
            </div>
            <div class="ad-field">
              <label class="ad-label">${escapeHtml(s.messageLabel)}</label>
              <textarea name="body" required class="ad-textarea" placeholder="${escapeHtml(s.messagePlaceholder)}"></textarea>
            </div>
            <div id="ad-upload-slot">${this.renderUploadControlsMarkup()}</div>
            <button type="submit" class="ad-btn" ${this.busy ? "disabled" : ""}>
              ${ICONS.send} ${escapeHtml(this.busy ? s.submitting : s.submitTicket)}
            </button>
          </form>
        </div>
      `;
    }

    const panelHtml = this.isOpen
      ? `
        <div class="ad-panel ${isLeft ? "left" : ""} ${isInline ? "inline" : ""}">
          <div class="ad-header">
            <div>
              <div class="ad-header-title">${escapeHtml(displayTitle)}</div>
              <div class="ad-header-sub">${escapeHtml(this.remote.name)}</div>
            </div>
            <div class="ad-header-actions">
              <div class="ad-lang-switch" role="group" aria-label="Language">
                <button type="button" class="ad-lang-btn ${this.locale === "tr" ? "active" : ""}" data-set-locale="tr">TR</button>
                <button type="button" class="ad-lang-btn ${this.locale === "en" ? "active" : ""}" data-set-locale="en">EN</button>
              </div>
              ${
                isInline
                  ? ""
                  : `<button type="button" class="ad-icon-btn" data-action="close" aria-label="${escapeHtml(s.closeAria)}">${ICONS.close}</button>`
              }
            </div>
          </div>

          ${contentHtml}

          ${
            this.remote.hideBranding
              ? ""
              : `<div class="ad-footer">
                  <span class="ad-footer-version">A-Destek v0.1.0</span>
                  <span class="ad-footer-powered">
                    <span>Powered by</span>
                    ${
                      this.config
                        ? `<img class="ad-powered-logo" src="${escapeHtml(this.config.apiUrl.replace(/\/$/, ""))}/brand/atlas-software.png" alt="Atlas Software" />`
                        : "Atlas Software"
                    }
                  </span>
                </div>`
          }
        </div>
      `
      : "";

    const launcherHtml = isInline
      ? ""
      : `
        <button type="button" class="ad-launcher ${isLeft ? "left" : ""}" data-action="toggle" aria-label="${escapeHtml(s.openAria)}">
          ${this.isOpen ? ICONS.close : ICONS.messageSquare}
          <span>${escapeHtml(displayTitle)}</span>
        </button>
      `;

    this.shadow.innerHTML = `<style>${WIDGET_STYLES}</style>${customCssBlock}${panelHtml}${launcherHtml}<div id="ad-lightbox-slot">${this.renderLightboxMarkup()}</div>`;
    this.bindEvents();
    if (this.activeTicket) {
      this.scrollMessagesToBottom();
    }
  }

  private bindEvents() {
    const toggleBtn = this.shadow.querySelector('[data-action="toggle"]');
    toggleBtn?.addEventListener("click", () => {
      if (this.isOpen) this.close();
      else this.open();
    });

    const closeBtn = this.shadow.querySelector('[data-action="close"]');
    closeBtn?.addEventListener("click", () => this.close());

    const newTicketCta = this.shadow.querySelector(
      '[data-action="start-new-ticket"]'
    );
    newTicketCta?.addEventListener("click", () => {
      this.disconnectTicketStream();
      this.stopCountdownTimer();
      this.pendingAttachments = [];
      this.activeTicket = null;
      this.activeMessages = [];
      this.notice = null;
      this.render();
    });

    const copyIdBtn = this.shadow.querySelector(
      '[data-action="copy-ticket-id"]'
    );
    copyIdBtn?.addEventListener("click", () => {
      const code =
        this.activeTicket?.publicCode ??
        this.activeTicket?.id.slice(0, 8).toUpperCase();
      if (!code) return;
      void navigator.clipboard?.writeText(code).catch(() => {});
      this.copiedTicketId = true;
      copyIdBtn.innerHTML = `${ICONS.check}<span>${escapeHtml(this.t().copiedId)}</span>`;
      setTimeout(() => {
        this.copiedTicketId = false;
        const btn = this.shadow.querySelector('[data-action="copy-ticket-id"]');
        if (btn) {
          btn.innerHTML = `${ICONS.copy}<span>${escapeHtml(this.t().copyId)}</span>`;
        }
      }, 1800);
    });

    this.bindUploadEvents();
    this.bindImagePreviewTriggers();
    this.bindLightboxEvents();

    this.shadow.querySelectorAll("[data-set-locale]").forEach((el) => {
      el.addEventListener("click", () => {
        const next = normalizeLocale(el.getAttribute("data-set-locale"));
        if (next) this.setLocale(next);
      });
    });

    const createForm = this.shadow.querySelector(
      'form[data-form="create"]'
    ) as HTMLFormElement | null;
    if (createForm) {
      const emitCreateDraft = () => {
        const fd = new FormData(createForm);
        const draftEmail = String(fd.get("email") ?? "").trim();
        const draftName = String(fd.get("name") ?? "").trim();
        const draftSubject = String(fd.get("subject") ?? "");
        const draftBody = String(fd.get("body") ?? "");
        this.pushLiveTyping({
          ticketId: null,
          customerEmail: draftEmail || undefined,
          customerName: draftName || undefined,
          subject: draftSubject,
          draftText: draftBody,
          isTyping:
            draftSubject.trim().length > 0 || draftBody.trim().length > 0,
        });
      };
      createForm.addEventListener("input", emitCreateDraft);
    }
    createForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      this.clearLiveTyping(null);
      const fd = new FormData(createForm);
      const email = String(fd.get("email") ?? "").trim();
      const name = String(fd.get("name") ?? "").trim();
      const subject = String(fd.get("subject") ?? "").trim();
      const priority = String(fd.get("priority") ?? "normal");
      const body = String(fd.get("body") ?? "").trim();

      this.email = email;
      this.customerName = name;
      this.busy = true;
      this.notice = null;
      this.render();

      let timezone: string | undefined;
      try {
        timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      } catch {
        // ignore
      }

      try {
        const res = await this.api<{
          ticket: PublicTicket;
          message: PublicMessage;
          messages?: PublicMessage[];
          serverNow?: string;
          inactivityTimeoutMinutes?: number;
        }>("/v1/public/tickets", {
          method: "POST",
          body: JSON.stringify({
            subject,
            body,
            priority,
            locale: this.locale,
            customer: {
              email,
              name: name || undefined,
              externalId: this.config?.customer?.externalId,
              metadata: this.config?.customer?.metadata,
            },
            identityHash: this.config?.customer?.identityHash,
            attachmentIds: this.pendingAttachments.map((a) => a.id),
            clientMeta: {
              pageUrl: window.location.href,
              timezone,
              screen: `${window.screen.width}x${window.screen.height}`,
            },
          }),
        });
        this.syncServerClock(res.serverNow);
        if (typeof res.inactivityTimeoutMinutes === "number") {
          this.remote.inactivityTimeoutMinutes = res.inactivityTimeoutMinutes;
        }
        this.pendingAttachments = [];
        this.activeTicket = res.ticket;
        this.activeMessages =
          res.messages && res.messages.length > 0
            ? res.messages
            : [res.message];
        this.connectTicketStream(res.ticket.id);
        this.startCountdownTimer();
        this.busy = false;
        this.render();
        this.scrollMessagesToBottom();
        this.focusReplyBox();
      } catch (err) {
        const eObj = err as Error & { code?: string };
        if (eObj.code === "ACTIVE_TICKET_EXISTS") {
          await this.loadActiveIpTicket();
          this.busy = false;
          this.render();
          this.scrollMessagesToBottom();
          return;
        }
        this.notice = err instanceof Error ? err.message : this.t().errSubmit;
        this.busy = false;
        this.render();
      }
    });

    const replyForm = this.shadow.querySelector(
      'form[data-form="reply"]'
    ) as HTMLFormElement | null;
    if (replyForm && this.activeTicket) {
      const currentTicketId = this.activeTicket.id;
      const textarea = replyForm.querySelector(
        'textarea[name="body"]'
      ) as HTMLTextAreaElement | null;
      textarea?.addEventListener("input", () => {
        this.pushLiveTyping({
          ticketId: currentTicketId,
          customerEmail: this.email || undefined,
          customerName: this.customerName || undefined,
          draftText: textarea.value,
          isTyping: textarea.value.trim().length > 0,
        });
      });
    }
    replyForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!this.activeTicket) return;
      this.clearLiveTyping(this.activeTicket.id);
      const fd = new FormData(replyForm);
      const body = String(fd.get("body") ?? "").trim();
      if (!body && this.pendingAttachments.length === 0) return;

      this.busy = true;
      this.notice = null;
      this.render();

      try {
        const res = await this.api<{
          message: PublicMessage;
          lastCustomerActivityAt?: string;
          serverNow?: string;
        }>(
          `/v1/public/tickets/${this.activeTicket.id}/messages`,
          {
            method: "POST",
            body: JSON.stringify({
              body,
              customerEmail: this.email || undefined,
              identityHash: this.config?.customer?.identityHash,
              attachmentIds: this.pendingAttachments.map((a) => a.id),
            }),
          }
        );
        this.syncServerClock(res.serverNow);
        if (res.lastCustomerActivityAt && this.activeTicket) {
          this.activeTicket = {
            ...this.activeTicket,
            lastCustomerActivityAt: res.lastCustomerActivityAt,
          };
          this.timeoutRecheckScheduled = false;
        }
        this.pendingAttachments = [];
        const exists = this.activeMessages.some(
          (m) => m.id === res.message.id
        );
        if (!exists) {
          this.activeMessages = [...this.activeMessages, res.message];
        }
        this.busy = false;
        this.render();
        this.startCountdownTimer();
        this.scrollMessagesToBottom();
        this.focusReplyBox();
      } catch (err) {
        const eObj = err as Error & { code?: string };
        if (eObj.code === "TICKET_CLOSED" && this.activeTicket) {
          this.activeTicket = { ...this.activeTicket, status: "closed" };
          this.disconnectTicketStream();
          this.busy = false;
          this.render();
          return;
        }
        this.notice = err instanceof Error ? err.message : this.t().errReply;
        this.busy = false;
        this.render();
      }
    });
  }

  private bindUploadEvents() {
    const pickBtn = this.shadow.querySelector('[data-action="pick-file"]');
    const fileInput = this.shadow.querySelector(
      "[data-file-input]"
    ) as HTMLInputElement | null;
    pickBtn?.addEventListener("click", () => fileInput?.click());
    fileInput?.addEventListener("change", () => {
      const file = fileInput.files?.[0];
      fileInput.value = "";
      if (file) {
        void this.uploadFile(file);
      }
    });
    this.shadow.querySelectorAll("[data-remove-att]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-remove-att");
        this.pendingAttachments = this.pendingAttachments.filter(
          (a) => a.id !== id
        );
        this.renderUploadArea();
      });
    });
  }
}

if (
  typeof customElements !== "undefined" &&
  !customElements.get("a-destek-widget")
) {
  customElements.define("a-destek-widget", ADestekWidgetElement);
}

let activeInstance: ADestekWidgetElement | null = null;

function initWidget(config: ADestekInitConfig): ADestekWidgetElement {
  const el = document.createElement("a-destek-widget") as ADestekWidgetElement;
  if (config.mount) {
    const target =
      typeof config.mount === "string"
        ? document.querySelector(config.mount)
        : config.mount;
    if (target) {
      target.innerHTML = "";
      target.appendChild(el);
    } else {
      document.body.appendChild(el);
    }
  } else {
    document.body.appendChild(el);
  }
  el.configure(config);
  activeInstance = el;
  return el;
}

declare global {
  interface Window {
    ADestek?: {
      init: typeof initWidget;
      open: () => void;
      close: () => void;
      setLocale: (locale: WidgetLocale) => void;
    };
  }
}

if (typeof window !== "undefined") {
  window.ADestek = {
    init: initWidget,
    open: () => activeInstance?.open(),
    close: () => activeInstance?.close(),
    setLocale: (locale: WidgetLocale) => activeInstance?.setLocale(locale),
  };

  const currentScript = document.currentScript as HTMLScriptElement | null;
  if (currentScript) {
    const apiUrl = currentScript.getAttribute("data-api-url");
    const projectKey = currentScript.getAttribute("data-project-key");
    if (apiUrl && projectKey) {
      const mount = currentScript.getAttribute("data-mount") ?? undefined;
      const mode =
        (currentScript.getAttribute("data-mode") as "floating" | "inline") ||
        (mount ? "inline" : "floating");
      const position =
        (currentScript.getAttribute("data-position") as
          | "bottom-right"
          | "bottom-left") || "bottom-right";
      const locale =
        normalizeLocale(currentScript.getAttribute("data-locale")) ?? undefined;

      const email = currentScript.getAttribute("data-user-email") ?? undefined;
      const name = currentScript.getAttribute("data-user-name") ?? undefined;
      const externalId =
        currentScript.getAttribute("data-user-id") ?? undefined;
      const identityHash =
        currentScript.getAttribute("data-user-hash") ?? undefined;

      const boot = () =>
        initWidget({
          apiUrl,
          projectKey,
          locale,
          mode,
          mount,
          position,
          customer: email
            ? { email, name, externalId, identityHash }
            : undefined,
        });

      if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", boot, { once: true });
      } else {
        boot();
      }
    }
  }
}
