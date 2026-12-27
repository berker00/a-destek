import type { FastifyInstance } from "fastify";
import { and, desc, eq, ilike, inArray, isNull, notInArray, or, sql } from "drizzle-orm";
import { agentReplySchema, updateTicketSchema } from "@a-destek/shared";
import { db } from "../db/index.js";
import {
  attachments,
  customers,
  messages,
  projects,
  ticketArchives,
  tickets,
  users,
} from "../db/schema.js";
import {
  archiveTicketConversation,
  getArchiveStorageStats,
  loadTicketConversation,
  restoreTicketConversation,
} from "../lib/archive-service.js";
import { isIpBanned } from "../lib/client-security.js";
import { liveTypingHub } from "../lib/live-typing.js";
import { buildSafeDownloadName } from "../lib/uploads.js";
import { dispatchWebhooks } from "../lib/webhooks.js";
import { requireSupportAgent } from "../middleware/auth.js";

export async function ticketRoutes(app: FastifyInstance): Promise<void> {
  app.get("/v1/tickets/stats", {
    preHandler: [requireSupportAgent],
    schema: { tags: ["Tickets"], summary: "Get ticket counts by status and priority" },
    handler: async () => {
      const [rows, archiveStats] = await Promise.all([
        db
          .select({
            status: tickets.status,
            priority: tickets.priority,
          })
          .from(tickets),
        getArchiveStorageStats(),
      ]);

      const stats = {
        total: rows.length,
        active: 0,
        archived: 0,
        open: 0,
        in_progress: 0,
        waiting_customer: 0,
        resolved: 0,
        closed: 0,
        urgent: 0,
        archiveStats,
      };

      for (const row of rows) {
        if (row.status === "resolved" || row.status === "closed") {
          stats.archived += 1;
        } else {
          stats.active += 1;
        }
        if (row.status === "open") stats.open += 1;
        if (row.status === "in_progress") stats.in_progress += 1;
        if (row.status === "waiting_customer") stats.waiting_customer += 1;
        if (row.status === "resolved") stats.resolved += 1;
        if (row.status === "closed") stats.closed += 1;
        if (
          row.priority === "urgent" &&
          row.status !== "resolved" &&
          row.status !== "closed"
        ) {
          stats.urgent += 1;
        }
      }

      return { stats };
    },
  });

  app.get<{
    Querystring: {
      view?: "active" | "archived" | "all";
      status?: string;
      priority?: string;
      projectId?: string;
      assigneeId?: string;
      search?: string;
      limit?: string;
      offset?: string;
    };
  }>("/v1/tickets", {
    preHandler: [requireSupportAgent],
    schema: { tags: ["Tickets"], summary: "List and filter support tickets" },
    handler: async (request) => {
      const { view, status, priority, projectId, assigneeId, search } =
        request.query;
      const limit = Math.min(Number(request.query.limit) || 50, 100);
      const offset = Math.max(Number(request.query.offset) || 0, 0);

      const hasSearch = Boolean(search && search.trim());
      const conditions = [];
      if (status && status !== "all") {
        conditions.push(eq(tickets.status, status));
      } else if (!hasSearch) {
        if (view === "archived") {
          conditions.push(inArray(tickets.status, ["resolved", "closed"]));
        } else if (view !== "all") {
          conditions.push(notInArray(tickets.status, ["resolved", "closed"]));
        }
      }
      if (priority && priority !== "all") {
        conditions.push(eq(tickets.priority, priority));
      }
      if (projectId && projectId !== "all") {
        conditions.push(eq(tickets.projectId, projectId));
      }
      if (assigneeId === "unassigned") {
        conditions.push(sql`${tickets.assigneeId} IS NULL`);
      } else if (assigneeId && assigneeId !== "all") {
        conditions.push(eq(tickets.assigneeId, assigneeId));
      }
      if (hasSearch && search) {
        const pattern = `%${search.trim()}%`;
        conditions.push(
          or(
            ilike(tickets.publicCode, pattern),
            ilike(tickets.subject, pattern),
            ilike(customers.email, pattern),
            ilike(customers.name, pattern),
            ilike(tickets.ipAddress, pattern)
          )
        );
      }

      const rows = await db
        .select({
          id: tickets.id,
          ticketNumber: tickets.ticketNumber,
          publicCode: tickets.publicCode,
          subject: tickets.subject,
          status: tickets.status,
          priority: tickets.priority,
          category: tickets.category,
          tags: tickets.tags,
          ipAddress: tickets.ipAddress,
          closedReason: tickets.closedReason,
          createdAt: tickets.createdAt,
          updatedAt: tickets.updatedAt,
          project: {
            id: projects.id,
            name: projects.name,
            slug: projects.slug,
          },
          customer: {
            id: customers.id,
            name: customers.name,
            email: customers.email,
            verified: customers.verified,
          },
          assignee: {
            id: users.id,
            name: users.name,
            email: users.email,
          },
          archive: {
            compression: ticketArchives.compression,
            originalBytes: ticketArchives.originalBytes,
            compressedBytes: ticketArchives.compressedBytes,
            messageCount: ticketArchives.messageCount,
          },
        })
        .from(tickets)
        .innerJoin(projects, eq(tickets.projectId, projects.id))
        .innerJoin(customers, eq(tickets.customerId, customers.id))
        .leftJoin(users, eq(tickets.assigneeId, users.id))
        .leftJoin(ticketArchives, eq(tickets.id, ticketArchives.ticketId))
        .where(conditions.length > 0 ? and(...conditions) : undefined)
        .orderBy(desc(tickets.updatedAt))
        .limit(limit)
        .offset(offset);

      return {
        tickets: rows.map((r) => ({
          ...r,
          archive: r.archive?.compression
            ? {
                ...r.archive,
                savedPercent:
                  r.archive.originalBytes > 0
                    ? Math.max(
                        0,
                        Math.round(
                          (1 -
                            r.archive.compressedBytes /
                              r.archive.originalBytes) *
                            100
                        )
                      )
                    : 0,
              }
            : null,
        })),
      };
    },
  });

  app.get<{ Params: { id: string } }>("/v1/tickets/:id", {
    preHandler: [requireSupportAgent],
    schema: { tags: ["Tickets"], summary: "Get full ticket detail and messages" },
    handler: async (request, reply) => {
      const [ticket] = await db
        .select({
          id: tickets.id,
          ticketNumber: tickets.ticketNumber,
          publicCode: tickets.publicCode,
          subject: tickets.subject,
          status: tickets.status,
          priority: tickets.priority,
          category: tickets.category,
          tags: tickets.tags,
          ipAddress: tickets.ipAddress,
          clientInfo: tickets.clientInfo,
          closedReason: tickets.closedReason,
          lastCustomerActivityAt: tickets.lastCustomerActivityAt,
          createdAt: tickets.createdAt,
          updatedAt: tickets.updatedAt,
          project: {
            id: projects.id,
            name: projects.name,
            slug: projects.slug,
            domain: projects.domain,
          },
          customer: {
            id: customers.id,
            name: customers.name,
            email: customers.email,
            externalId: customers.externalId,
            verified: customers.verified,
            metadata: customers.metadata,
          },
          assignee: {
            id: users.id,
            name: users.name,
            email: users.email,
          },
        })
        .from(tickets)
        .innerJoin(projects, eq(tickets.projectId, projects.id))
        .innerJoin(customers, eq(tickets.customerId, customers.id))
        .leftJoin(users, eq(tickets.assigneeId, users.id))
        .where(eq(tickets.id, request.params.id))
        .limit(1);

      if (!ticket) {
        return reply.status(404).send({ error: "NOT_FOUND" });
      }

      const conversation = await loadTicketConversation(ticket.id, true);
      return {
        ticket: {
          ...ticket,
          isIpBanned: ticket.ipAddress ? isIpBanned(ticket.ipAddress) : false,
        },
        messages: conversation.messages,
        archive: conversation.archive,
      };
    },
  });

  app.patch<{ Params: { id: string } }>("/v1/tickets/:id", {
    preHandler: [requireSupportAgent],
    schema: { tags: ["Tickets"], summary: "Update ticket status, priority, assignee, or tags" },
    handler: async (request, reply) => {
      const parsed = updateTicketSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: "VALIDATION_ERROR",
          details: parsed.error.flatten(),
        });
      }

      const reopening =
        parsed.data.status === "open" ||
        parsed.data.status === "in_progress" ||
        parsed.data.status === "waiting_customer";
      const closing =
        parsed.data.status === "resolved" || parsed.data.status === "closed";

      const [updated] = await db
        .update(tickets)
        .set({
          ...parsed.data,
          ...(reopening
            ? { lastCustomerActivityAt: new Date(), closedReason: null }
            : {}),
          ...(closing ? { closedReason: parsed.data.status } : {}),
          updatedAt: new Date(),
        })
        .where(eq(tickets.id, request.params.id))
        .returning();

      if (!updated) {
        return reply.status(404).send({ error: "NOT_FOUND" });
      }

      let archive = null;
      if (parsed.data.status === "resolved" || parsed.data.status === "closed") {
        archive = await archiveTicketConversation(updated.id);
        liveTypingHub.setAgentTyping(updated.id, request.user.name, false);
      } else if (
        parsed.data.status === "open" ||
        parsed.data.status === "in_progress" ||
        parsed.data.status === "waiting_customer"
      ) {
        await restoreTicketConversation(updated.id);
      }

      const event =
        parsed.data.status === "closed" ? "ticket.closed" : "ticket.updated";
      void dispatchWebhooks(updated.projectId, event, {
        ticketId: updated.id,
        ticketNumber: updated.ticketNumber,
        status: updated.status,
        priority: updated.priority,
      });

      if (parsed.data.status) {
        liveTypingHub.emitPublicTicketStatus(updated.id, updated.status);
        liveTypingHub.emitTicketEvent(updated.id, updated.projectId, "replied");
      }

      return { ticket: updated, archive };
    },
  });

  app.post<{ Params: { id: string } }>("/v1/tickets/:id/messages", {
    preHandler: [requireSupportAgent],
    schema: { tags: ["Tickets"], summary: "Post an agent reply or internal note" },
    handler: async (request, reply) => {
      const parsed = agentReplySchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: "VALIDATION_ERROR",
          details: parsed.error.flatten(),
        });
      }

      const trimmedBody = parsed.data.body.trim();
      const attachmentIds = parsed.data.attachmentIds ?? [];
      if (!trimmedBody && attachmentIds.length === 0) {
        return reply.status(400).send({
          error: "EMPTY_MESSAGE",
          message: "Provide a message body or at least one file attachment.",
        });
      }

      const [ticket] = await db
        .select()
        .from(tickets)
        .where(eq(tickets.id, request.params.id))
        .limit(1);

      if (!ticket) {
        return reply.status(404).send({ error: "NOT_FOUND" });
      }

      if (
        (ticket.status === "resolved" || ticket.status === "closed") &&
        !parsed.data.isInternalNote
      ) {
        return reply.status(409).send({
          error: "TICKET_CLOSED",
          message:
            "This ticket is resolved/closed. Reopen it before sending a public reply.",
        });
      }

      if (ticket.status === "resolved" || ticket.status === "closed") {
        await restoreTicketConversation(ticket.id);
      }

      const [msg] = await db
        .insert(messages)
        .values({
          ticketId: ticket.id,
          senderType: "agent",
          senderUserId: request.user.sub,
          senderName: request.user.name,
          body: trimmedBody,
          isInternalNote: parsed.data.isInternalNote,
        })
        .returning();

      let linkedAttachments: Array<{
        id: string;
        originalName: string;
        extension: string;
        mimeType: string;
        sizeBytes: number;
      }> = [];

      if (attachmentIds.length > 0) {
        const updatedAtts = await db
          .update(attachments)
          .set({
            projectId: ticket.projectId,
            ticketId: ticket.id,
            messageId: msg.id,
            archivedMessageId: msg.id,
            isInternalNote: parsed.data.isInternalNote,
          })
          .where(
            and(
              inArray(attachments.id, attachmentIds),
              eq(attachments.uploaderType, "agent"),
              isNull(attachments.messageId)
            )
          )
          .returning({
            id: attachments.id,
            storageName: attachments.storageName,
            extension: attachments.extension,
            mimeType: attachments.mimeType,
            sizeBytes: attachments.sizeBytes,
          });
        linkedAttachments = updatedAtts.map((a) => ({
          id: a.id,
          originalName: buildSafeDownloadName(a.storageName, a.extension),
          extension: a.extension,
          mimeType: a.mimeType,
          sizeBytes: a.sizeBytes,
        }));
      }

      const nextStatus =
        !parsed.data.isInternalNote && ticket.status === "open"
          ? "waiting_customer"
          : ticket.status;

      await db
        .update(tickets)
        .set({
          status: nextStatus,
          assigneeId: ticket.assigneeId ?? request.user.sub,
          updatedAt: new Date(),
        })
        .where(eq(tickets.id, ticket.id));

      if (!parsed.data.isInternalNote) {
        liveTypingHub.setAgentTyping(ticket.id, request.user.name, false);
        liveTypingHub.emitPublicMessage(ticket.id, {
          id: msg.id,
          senderType: msg.senderType,
          senderName: msg.senderName,
          body: msg.body,
          createdAt: msg.createdAt.toISOString(),
          attachments: linkedAttachments,
        });
        if (nextStatus !== ticket.status) {
          liveTypingHub.emitPublicTicketStatus(ticket.id, nextStatus);
        }
        void dispatchWebhooks(ticket.projectId, "ticket.replied", {
          ticketId: ticket.id,
          ticketNumber: ticket.ticketNumber,
          senderType: "agent",
          senderName: request.user.name,
          body: msg.body,
          attachmentsCount: linkedAttachments.length,
        });
      }

      return reply
        .status(201)
        .send({ message: { ...msg, attachments: linkedAttachments } });
    },
  });

  app.post<{ Params: { id: string }; Body: { isTyping?: boolean } }>(
    "/v1/tickets/:id/typing",
    {
      preHandler: [requireSupportAgent],
      schema: {
        tags: ["Tickets"],
        summary: "Notify customer widget that an agent is currently typing a reply",
      },
      handler: async (request) => {
        const isTyping = Boolean(request.body?.isTyping);
        liveTypingHub.setAgentTyping(
          request.params.id,
          request.user.name,
          isTyping
        );
        return { ok: true };
      },
    }
  );
}
