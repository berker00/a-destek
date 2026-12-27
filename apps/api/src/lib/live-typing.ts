import { EventEmitter } from "node:events";

export interface LiveTypingDraft {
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

export type LiveStreamEvent =
  | { type: "snapshot"; drafts: LiveTypingDraft[] }
  | { type: "draft_update"; draft: LiveTypingDraft }
  | { type: "draft_remove"; key: string }
    | {
        type: "ticket_event";
        ticketId: string;
        projectId: string;
        kind: "created" | "replied";
      }
    | {
        type: "internal_event";
        requestId: string;
        departmentId: string;
        linkedTicketId: string | null;
        kind: "created" | "replied" | "updated";
      };

export interface PublicLiveAttachment {
  id: string;
  originalName: string;
  extension: string;
  mimeType: string;
  sizeBytes: number;
}

export interface PublicLiveMessage {
  id: string;
  senderType: string;
  senderName: string;
  body: string;
  createdAt: string;
  attachments?: PublicLiveAttachment[];
}

export type TicketPublicEvent =
  | { type: "agent_typing"; isTyping: boolean; agentName: string }
  | { type: "new_message"; message: PublicLiveMessage }
  | { type: "ticket_status"; status: string; reason?: string };

const DRAFT_TTL_MS = 15_000;
const AGENT_TYPING_TTL_MS = 6_000;

class LiveTypingHub {
  private readonly drafts = new Map<string, LiveTypingDraft>();
  private readonly agentTyping = new Map<
    string,
    { agentName: string; updatedAt: number }
  >();
  private readonly emitter = new EventEmitter();
  private readonly ticketEmitter = new EventEmitter();
  private readonly cleanupTimer: NodeJS.Timeout;

  constructor() {
    this.emitter.setMaxListeners(200);
    this.ticketEmitter.setMaxListeners(500);
    this.cleanupTimer = setInterval(() => this.pruneExpired(), 3000);
    this.cleanupTimer.unref();
  }

  public getActiveDrafts(): LiveTypingDraft[] {
    this.pruneExpired();
    return Array.from(this.drafts.values()).sort(
      (a, b) => b.updatedAt - a.updatedAt
    );
  }

  public upsertDraft(input: {
    sessionId: string;
    projectId: string;
    projectName: string;
    ticketId: string | null;
    customerEmail?: string | null;
    customerName?: string | null;
    subject?: string | null;
    draftText: string;
    isTyping: boolean;
  }): void {
    const key = input.ticketId
      ? `ticket:${input.ticketId}:${input.sessionId}`
      : `new:${input.projectId}:${input.sessionId}`;

    const hasContent =
      input.draftText.trim().length > 0 ||
      (input.subject?.trim().length ?? 0) > 0;

    if (!input.isTyping || !hasContent) {
      if (this.drafts.delete(key)) {
        this.emitter.emit("event", {
          type: "draft_remove",
          key,
        } satisfies LiveStreamEvent);
      }
      return;
    }

    const draft: LiveTypingDraft = {
      key,
      sessionId: input.sessionId,
      projectId: input.projectId,
      projectName: input.projectName,
      ticketId: input.ticketId,
      customerEmail: input.customerEmail?.trim() || null,
      customerName: input.customerName?.trim() || null,
      subject: input.subject?.trim() || null,
      draftText: input.draftText.slice(0, 4000),
      updatedAt: Date.now(),
    };

    this.drafts.set(key, draft);
    this.emitter.emit("event", {
      type: "draft_update",
      draft,
    } satisfies LiveStreamEvent);
  }

  public emitTicketEvent(
    ticketId: string,
    projectId: string,
    kind: "created" | "replied"
  ): void {
    this.emitter.emit("event", {
      type: "ticket_event",
      ticketId,
      projectId,
      kind,
    } satisfies LiveStreamEvent);
  }

  public emitInternalEvent(
    requestId: string,
    departmentId: string,
    linkedTicketId: string | null,
    kind: "created" | "replied" | "updated"
  ): void {
    this.emitter.emit("event", {
      type: "internal_event",
      requestId,
      departmentId,
      linkedTicketId,
      kind,
    } satisfies LiveStreamEvent);
  }

  public setAgentTyping(
    ticketId: string,
    agentName: string,
    isTyping: boolean
  ): void {
    if (!isTyping) {
      if (this.agentTyping.delete(ticketId)) {
        this.ticketEmitter.emit(`ticket:${ticketId}`, {
          type: "agent_typing",
          isTyping: false,
          agentName,
        } satisfies TicketPublicEvent);
      }
      return;
    }

    this.agentTyping.set(ticketId, {
      agentName,
      updatedAt: Date.now(),
    });
    this.ticketEmitter.emit(`ticket:${ticketId}`, {
      type: "agent_typing",
      isTyping: true,
      agentName,
    } satisfies TicketPublicEvent);
  }

  public getAgentTyping(ticketId: string): { isTyping: boolean; agentName: string } | null {
    const entry = this.agentTyping.get(ticketId);
    if (!entry) return null;
    if (Date.now() - entry.updatedAt > AGENT_TYPING_TTL_MS) {
      this.agentTyping.delete(ticketId);
      return null;
    }
    return { isTyping: true, agentName: entry.agentName };
  }

  public emitPublicMessage(
    ticketId: string,
    message: PublicLiveMessage
  ): void {
    this.ticketEmitter.emit(`ticket:${ticketId}`, {
      type: "new_message",
      message,
    } satisfies TicketPublicEvent);
  }

  public emitPublicTicketStatus(
    ticketId: string,
    status: string,
    reason?: string
  ): void {
    this.ticketEmitter.emit(`ticket:${ticketId}`, {
      type: "ticket_status",
      status,
      reason,
    } satisfies TicketPublicEvent);
  }

  public subscribe(listener: (event: LiveStreamEvent) => void): () => void {
    this.emitter.on("event", listener);
    return () => {
      this.emitter.off("event", listener);
    };
  }

  public subscribeTicket(
    ticketId: string,
    listener: (event: TicketPublicEvent) => void
  ): () => void {
    const channel = `ticket:${ticketId}`;
    this.ticketEmitter.on(channel, listener);
    return () => {
      this.ticketEmitter.off(channel, listener);
    };
  }

  private pruneExpired(): void {
    const now = Date.now();
    for (const [key, draft] of this.drafts.entries()) {
      if (now - draft.updatedAt > DRAFT_TTL_MS) {
        this.drafts.delete(key);
        this.emitter.emit("event", {
          type: "draft_remove",
          key,
        } satisfies LiveStreamEvent);
      }
    }
    for (const [ticketId, entry] of this.agentTyping.entries()) {
      if (now - entry.updatedAt > AGENT_TYPING_TTL_MS) {
        this.agentTyping.delete(ticketId);
        this.ticketEmitter.emit(`ticket:${ticketId}`, {
          type: "agent_typing",
          isTyping: false,
          agentName: entry.agentName,
        } satisfies TicketPublicEvent);
      }
    }
  }
}

export const liveTypingHub = new LiveTypingHub();
