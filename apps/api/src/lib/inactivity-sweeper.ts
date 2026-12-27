import { and, inArray, lt, eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { messages, tickets } from "../db/schema.js";
import { archiveTicketConversation } from "./archive-service.js";
import { liveTypingHub } from "./live-typing.js";
import { dispatchWebhooks } from "./webhooks.js";

const DEFAULT_TIMEOUT_MINUTES = 5;

export function getInactivityTimeoutMinutes(): number {
  const envVal = Number(process.env.TICKET_INACTIVITY_TIMEOUT_MINUTES);
  if (Number.isFinite(envVal) && envVal >= 1 && envVal <= 1440) {
    return envVal;
  }
  return DEFAULT_TIMEOUT_MINUTES;
}

export async function sweepInactiveTickets(): Promise<number> {
  const minutes = getInactivityTimeoutMinutes();
  const cutoff = new Date(Date.now() - minutes * 60 * 1000);

  const expired = await db
    .select({
      id: tickets.id,
      projectId: tickets.projectId,
      ticketNumber: tickets.ticketNumber,
    })
    .from(tickets)
    .where(
      and(
        inArray(tickets.status, ["open", "in_progress", "waiting_customer"]),
        lt(tickets.lastCustomerActivityAt, cutoff)
      )
    );

  if (expired.length === 0) return 0;

  for (const t of expired) {
    await db.insert(messages).values({
      ticketId: t.id,
      senderType: "system",
      senderName: "A-Destek",
      body: `Müşteri ${minutes} dakika boyunca yanıt vermediği için talep otomatik olarak zaman aşımına uğradı ve kapatıldı.`,
      isInternalNote: false,
    });

    await db
      .update(tickets)
      .set({
        status: "closed",
        closedReason: "timeout",
        updatedAt: new Date(),
      })
      .where(eq(tickets.id, t.id));

    await archiveTicketConversation(t.id);
    liveTypingHub.emitPublicTicketStatus(t.id, "closed", "timeout");
    liveTypingHub.emitTicketEvent(t.id, t.projectId, "replied");

    void dispatchWebhooks(t.projectId, "ticket.closed", {
      ticketId: t.id,
      ticketNumber: t.ticketNumber,
      status: "closed",
      reason: "timeout",
    });
  }

  return expired.length;
}

let sweeperTimer: NodeJS.Timeout | null = null;

export function startInactivitySweeper(): void {
  if (sweeperTimer) return;
  sweeperTimer = setInterval(() => {
    void sweepInactiveTickets().catch(() => {});
  }, 15_000);
  sweeperTimer.unref();
}
