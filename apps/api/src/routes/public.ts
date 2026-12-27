import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { hasFeature } from "@a-destek/licensing";
import {
  publicCreateTicketSchema,
  publicReplyTicketSchema,
} from "@a-destek/shared";
import { db } from "../db/index.js";
import {
  attachments,
  customers,
  messages,
  projects,
  tickets,
} from "../db/schema.js";
import { generateTicketPublicCode, verifyCustomerHmac } from "../lib/crypto.js";
import { z } from "zod";
import { loadTicketConversation } from "../lib/archive-service.js";
import {
  collectClientTelemetry,
  extractClientIp,
  isIpBanned,
} from "../lib/client-security.js";
import { getInactivityTimeoutMinutes } from "../lib/inactivity-sweeper.js";
import { getActiveLicenseState } from "../lib/license-service.js";
import { liveTypingHub } from "../lib/live-typing.js";
import {
  createRateLimitHook,
  sanitizeCustomCss,
} from "../lib/security-guards.js";
import { getActiveFileSharingConfig } from "../lib/uploads.js";

const publicTicketCreateLimit = createRateLimitHook({
  bucket: "pub_ticket_create",
  max: 10,
  windowMs: 10 * 60 * 1000,
});

const publicReplyLimit = createRateLimitHook({
  bucket: "pub_ticket_reply",
  max: 30,
  windowMs: 60 * 1000,
});

const publicLiveTypingLimit = createRateLimitHook({
  bucket: "pub_live_typing",
  max: 180,
  windowMs: 60 * 1000,
});
import { dispatchWebhooks } from "../lib/webhooks.js";
import {
  getWelcomeMessageConfig,
  resolveWelcomeText,
} from "../lib/welcome-bot.js";

const publicLiveTypingSchema = z.object({
  sessionId: z.string().min(4).max(128),
  ticketId: z.string().uuid().nullable().optional(),
  customerEmail: z.string().max(255).optional().nullable(),
  customerName: z.string().max(120).optional().nullable(),
  subject: z.string().max(240).optional().nullable(),
  draftText: z.string().max(4000).default(""),
  isTyping: z.boolean().default(true),
});

async function resolveProjectFromRequest(
  request: FastifyRequest,
  reply: FastifyReply
) {
  const headerKey = request.headers["x-adestek-key"];
  const queryKey = (request.query as Record<string, string | undefined>)?.apiKey;
  const apiKey =
    (typeof headerKey === "string" ? headerKey : undefined) || queryKey;

  if (!apiKey) {
    reply.status(401).send({
      error: "MISSING_API_KEY",
      message: "Provide your project key in the X-ADestek-Key header.",
    });
    return null;
  }

  const [project] = await db
    .select()
    .from(projects)
    .where(eq(projects.apiKey, apiKey.trim()))
    .limit(1);

  if (!project) {
    reply.status(401).send({
      error: "INVALID_API_KEY",
      message: "Invalid project API key.",
    });
    return null;
  }

  return project;
}

export async function publicRoutes(app: FastifyInstance): Promise<void> {
  app.get("/v1/public/config", {
    schema: { tags: ["Public / Widget"], summary: "Fetch public widget configuration" },
    handler: async (request, reply) => {
      const project = await resolveProjectFromRequest(request, reply);
      if (!project) return;

      const license = getActiveLicenseState();
      const canHideBranding =
        project.hideBranding && hasFeature(license, "white_label");
      const allowedCustomCss = hasFeature(license, "custom_css")
        ? sanitizeCustomCss(project.customCss)
        : null;

      const fileConfig = getActiveFileSharingConfig();
      const welcomeConfig = getWelcomeMessageConfig();
      const clientIp = extractClientIp(request);

      return {
        project: {
          name: project.name,
          widgetPosition: project.widgetPosition,
          widgetLocale: project.widgetLocale,
          widgetTitle: project.widgetTitle,
          widgetGreeting: project.widgetGreeting,
          hideBranding: canHideBranding,
          customCss: allowedCustomCss,
          liveTypingPreview: hasFeature(license, "live_typing_preview"),
          ipBanned: isIpBanned(clientIp),
          inactivityTimeoutMinutes: getInactivityTimeoutMinutes(),
          welcomeBot: {
            enabled: welcomeConfig.enabled,
            botName: welcomeConfig.botName,
            messageTr: welcomeConfig.messageTr,
            messageEn: welcomeConfig.messageEn,
          },
          fileSharing: {
            enabled: fileConfig.enabled && fileConfig.allowCustomerUploads,
            maxFileSizeMb: fileConfig.maxFileSizeMb,
            allowedExtensions: fileConfig.allowedExtensions,
          },
        },
      };
    },
  });

  // IP-scoped single active ticket lookup (replaces email lookup; old closed tickets are never exposed)
  app.get("/v1/public/active-ticket", {
    schema: {
      tags: ["Public / Widget"],
      summary: "Get the single currently active ticket for the caller IP address",
    },
    handler: async (request, reply) => {
      const project = await resolveProjectFromRequest(request, reply);
      if (!project) return;

      const clientIp = extractClientIp(request);
      if (isIpBanned(clientIp)) {
        return reply.status(403).send({
          error: "IP_BANNED",
          message: "Access to support has been restricted for your IP address.",
        });
      }

      const [active] = await db
        .select({
          ticket: tickets,
          customerEmail: customers.email,
          customerName: customers.name,
        })
        .from(tickets)
        .innerJoin(customers, eq(tickets.customerId, customers.id))
        .where(
          and(
            eq(tickets.projectId, project.id),
            eq(tickets.ipAddress, clientIp),
            inArray(tickets.status, ["open", "in_progress", "waiting_customer"])
          )
        )
        .orderBy(desc(tickets.updatedAt))
        .limit(1);

      if (!active) {
        return {
          ticket: null,
          messages: [],
          serverNow: new Date().toISOString(),
          inactivityTimeoutMinutes: getInactivityTimeoutMinutes(),
        };
      }

      const conversation = await loadTicketConversation(active.ticket.id, false);
      return {
        ticket: {
          ...active.ticket,
          customerEmail: active.customerEmail,
          customerName: active.customerName,
        },
        messages: conversation.messages,
        serverNow: new Date().toISOString(),
        inactivityTimeoutMinutes: getInactivityTimeoutMinutes(),
      };
    },
  });

  // Email-based history lookup is disabled by security policy
  app.get("/v1/public/tickets", {
    schema: {
      tags: ["Public / Widget"],
      summary: "Disabled — tickets are strictly IP-scoped single active sessions",
    },
    handler: async (_request, reply) => {
      return reply.status(403).send({
        error: "HISTORY_LOOKUP_DISABLED",
        message: "Email-based ticket history lookup is disabled.",
      });
    },
  });

  app.post("/v1/public/tickets", {
    preHandler: [publicTicketCreateLimit],
    schema: { tags: ["Public / Widget"], summary: "Create a new customer support ticket" },
    handler: async (request, reply) => {
      const project = await resolveProjectFromRequest(request, reply);
      if (!project) return;

      const parsed = publicCreateTicketSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: "VALIDATION_ERROR",
          details: parsed.error.flatten(),
        });
      }

      const telemetry = collectClientTelemetry(request, parsed.data.clientMeta);
      if (isIpBanned(telemetry.ipAddress)) {
        return reply.status(403).send({
          error: "IP_BANNED",
          message: "Access to support has been restricted for your IP address.",
        });
      }

      // Strictly enforce single active ticket per IP address
      const [existingActive] = await db
        .select({
          id: tickets.id,
          ticketNumber: tickets.ticketNumber,
          publicCode: tickets.publicCode,
        })
        .from(tickets)
        .where(
          and(
            eq(tickets.projectId, project.id),
            eq(tickets.ipAddress, telemetry.ipAddress),
            inArray(tickets.status, ["open", "in_progress", "waiting_customer"])
          )
        )
        .limit(1);

      if (existingActive) {
        return reply.status(409).send({
          error: "ACTIVE_TICKET_EXISTS",
          activeTicketId: existingActive.id,
          ticketNumber: existingActive.ticketNumber,
          publicCode: existingActive.publicCode,
          message:
            "You already have an open support ticket from this IP address.",
        });
      }

      const email = parsed.data.customer.email.trim().toLowerCase();
      const verified = verifyCustomerHmac(
        email,
        project.hmacSecret,
        parsed.data.identityHash
      );
      const displayName =
        parsed.data.customer.name?.trim() || email.split("@")[0] || "Customer";

      const existingCustomers = await db
        .select()
        .from(customers)
        .where(
          and(eq(customers.projectId, project.id), eq(customers.email, email))
        )
        .limit(1);

      let customer = existingCustomers[0];
      if (!customer) {
        const [inserted] = await db
          .insert(customers)
          .values({
            projectId: project.id,
            email,
            name: displayName,
            externalId: parsed.data.customer.externalId ?? null,
            verified,
            metadata: parsed.data.customer.metadata ?? {},
          })
          .returning();
        customer = inserted;
      } else {
        const [updated] = await db
          .update(customers)
          .set({
            name: parsed.data.customer.name?.trim() || customer.name,
            externalId: parsed.data.customer.externalId ?? customer.externalId,
            verified: customer.verified || verified,
            metadata: parsed.data.customer.metadata
              ? { ...customer.metadata, ...parsed.data.customer.metadata }
              : customer.metadata,
            updatedAt: new Date(),
          })
          .where(eq(customers.id, customer.id))
          .returning();
        customer = updated;
      }

      const now = new Date();
      const [ticket] = await db
        .insert(tickets)
        .values({
          publicCode: generateTicketPublicCode(),
          projectId: project.id,
          customerId: customer.id,
          subject: parsed.data.subject.trim(),
          priority: parsed.data.priority,
          category: parsed.data.category?.trim() || null,
          status: "open",
          ipAddress: telemetry.ipAddress,
          clientInfo: {
            browser: telemetry.browser,
            os: telemetry.os,
            userAgent: telemetry.userAgent,
            acceptLanguage: telemetry.acceptLanguage,
            pageUrl: telemetry.pageUrl,
            timezone: telemetry.timezone,
            screen: telemetry.screen,
          },
          lastCustomerActivityAt: now,
        })
        .returning();

      const [initialMessage] = await db
        .insert(messages)
        .values({
          ticketId: ticket.id,
          senderType: "customer",
          senderName: customer.name || email,
          body: parsed.data.body.trim(),
          isInternalNote: false,
        })
        .returning();

      const attachmentIds = parsed.data.attachmentIds ?? [];
      let linkedAttachments: Array<{
        id: string;
        originalName: string;
        extension: string;
        mimeType: string;
        sizeBytes: number;
      }> = [];
      if (attachmentIds.length > 0) {
        linkedAttachments = await db
          .update(attachments)
          .set({
            ticketId: ticket.id,
            messageId: initialMessage.id,
            archivedMessageId: initialMessage.id,
            isInternalNote: false,
          })
          .where(
            and(
              inArray(attachments.id, attachmentIds),
              eq(attachments.projectId, project.id),
              eq(attachments.uploaderType, "customer"),
              isNull(attachments.messageId)
            )
          )
          .returning({
            id: attachments.id,
            originalName: attachments.originalName,
            extension: attachments.extension,
            mimeType: attachments.mimeType,
            sizeBytes: attachments.sizeBytes,
          });
      }

      const welcomeLocale =
        parsed.data.locale ?? (project.widgetLocale === "en" ? "en" : "tr");
      const welcomeText = resolveWelcomeText(welcomeLocale);
      let botMessage: typeof initialMessage | null = null;
      if (welcomeText) {
        const welcomeCfg = getWelcomeMessageConfig();
        const [insertedBot] = await db
          .insert(messages)
          .values({
            ticketId: ticket.id,
            senderType: "bot",
            senderName: welcomeCfg.botName || "A-Destek Bot",
            body: welcomeText,
            isInternalNote: false,
            createdAt: new Date(now.getTime() + 25),
          })
          .returning();
        botMessage = insertedBot ?? null;
      }

      void dispatchWebhooks(project.id, "ticket.created", {
        ticketId: ticket.id,
        publicCode: ticket.publicCode,
        ticketNumber: ticket.ticketNumber,
        subject: ticket.subject,
        priority: ticket.priority,
        customerEmail: customer.email,
        customerName: customer.name,
      });

      liveTypingHub.emitTicketEvent(ticket.id, project.id, "created");

      const firstMessageWithAtts = {
        ...initialMessage,
        attachments: linkedAttachments,
      };
      const botMessageWithAtts = botMessage
        ? { ...botMessage, attachments: [] }
        : null;

      return reply.status(201).send({
        ticket,
        message: firstMessageWithAtts,
        botMessage: botMessageWithAtts,
        messages: botMessageWithAtts
          ? [firstMessageWithAtts, botMessageWithAtts]
          : [firstMessageWithAtts],
        serverNow: now.toISOString(),
        inactivityTimeoutMinutes: getInactivityTimeoutMinutes(),
      });
    },
  });

  app.get<{
    Params: { id: string };
    Querystring: { apiKey?: string };
  }>("/v1/public/tickets/:id", {
    schema: { tags: ["Public / Widget"], summary: "Fetch active ticket detail for caller IP" },
    handler: async (request, reply) => {
      const project = await resolveProjectFromRequest(request, reply);
      if (!project) return;

      const clientIp = extractClientIp(request);
      if (isIpBanned(clientIp)) {
        return reply.status(403).send({ error: "IP_BANNED" });
      }

      const [row] = await db
        .select({
          ticket: tickets,
        })
        .from(tickets)
        .where(
          and(
            eq(tickets.id, request.params.id),
            eq(tickets.projectId, project.id),
            eq(tickets.ipAddress, clientIp),
            inArray(tickets.status, ["open", "in_progress", "waiting_customer"])
          )
        )
        .limit(1);

      if (!row) {
        return reply.status(404).send({ error: "NOT_FOUND" });
      }

      const conversation = await loadTicketConversation(row.ticket.id, false);
      return {
        ticket: row.ticket,
        messages: conversation.messages,
      };
    },
  });

  app.post<{ Params: { id: string } }>("/v1/public/tickets/:id/messages", {
    preHandler: [publicReplyLimit],
    schema: { tags: ["Public / Widget"], summary: "Post a customer reply to the active IP ticket" },
    handler: async (request, reply) => {
      const project = await resolveProjectFromRequest(request, reply);
      if (!project) return;

      const clientIp = extractClientIp(request);
      if (isIpBanned(clientIp)) {
        return reply.status(403).send({
          error: "IP_BANNED",
          message: "Access to support has been restricted for your IP address.",
        });
      }

      const parsed = publicReplyTicketSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: "VALIDATION_ERROR",
          details: parsed.error.flatten(),
        });
      }

      const [row] = await db
        .select({
          ticket: tickets,
          customer: customers,
        })
        .from(tickets)
        .innerJoin(customers, eq(tickets.customerId, customers.id))
        .where(
          and(
            eq(tickets.id, request.params.id),
            eq(tickets.projectId, project.id),
            eq(tickets.ipAddress, clientIp)
          )
        )
        .limit(1);

      if (!row) {
        return reply.status(404).send({ error: "NOT_FOUND" });
      }

      const trimmedBody = parsed.data.body.trim();
      const attachmentIds = parsed.data.attachmentIds ?? [];
      if (!trimmedBody && attachmentIds.length === 0) {
        return reply.status(400).send({
          error: "EMPTY_MESSAGE",
          message: "Provide a message body or at least one file attachment.",
        });
      }

      if (row.ticket.status === "resolved" || row.ticket.status === "closed") {
        return reply.status(409).send({
          error: "TICKET_CLOSED",
          message:
            "This ticket has been closed and can no longer receive replies.",
        });
      }

      const [msg] = await db
        .insert(messages)
        .values({
          ticketId: row.ticket.id,
          senderType: "customer",
          senderName: row.customer.name || row.customer.email,
          body: trimmedBody,
          isInternalNote: false,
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
        linkedAttachments = await db
          .update(attachments)
          .set({
            ticketId: row.ticket.id,
            messageId: msg.id,
            archivedMessageId: msg.id,
            isInternalNote: false,
          })
          .where(
            and(
              inArray(attachments.id, attachmentIds),
              eq(attachments.projectId, project.id),
              eq(attachments.uploaderType, "customer"),
              isNull(attachments.messageId)
            )
          )
          .returning({
            id: attachments.id,
            originalName: attachments.originalName,
            extension: attachments.extension,
            mimeType: attachments.mimeType,
            sizeBytes: attachments.sizeBytes,
          });
      }

      const nextStatus =
        row.ticket.status === "waiting_customer" || row.ticket.status === "resolved"
          ? "open"
          : row.ticket.status;

      const now = new Date();
      await db
        .update(tickets)
        .set({
          status: nextStatus,
          lastCustomerActivityAt: now,
          updatedAt: now,
        })
        .where(eq(tickets.id, row.ticket.id));

      void dispatchWebhooks(project.id, "ticket.replied", {
        ticketId: row.ticket.id,
        publicCode: row.ticket.publicCode,
        ticketNumber: row.ticket.ticketNumber,
        senderType: "customer",
        senderName: msg.senderName,
        body: msg.body,
        attachmentsCount: linkedAttachments.length,
      });

      liveTypingHub.emitTicketEvent(row.ticket.id, project.id, "replied");

      return reply.status(201).send({
        message: { ...msg, attachments: linkedAttachments },
        lastCustomerActivityAt: now.toISOString(),
        serverNow: now.toISOString(),
      });
    },
  });

  app.post("/v1/public/live-typing", {
    preHandler: [publicLiveTypingLimit],
    schema: {
      tags: ["Public / Widget"],
      summary: "Stream customer live keystrokes to support agents in real time",
    },
    handler: async (request, reply) => {
      const project = await resolveProjectFromRequest(request, reply);
      if (!project) return;

      if (!hasFeature(getActiveLicenseState(), "live_typing_preview")) {
        return { ok: true, licensed: false };
      }

      if (isIpBanned(extractClientIp(request))) {
        return reply.status(403).send({ error: "IP_BANNED" });
      }

      const parsed = publicLiveTypingSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({ error: "VALIDATION_ERROR" });
      }

      liveTypingHub.upsertDraft({
        sessionId: parsed.data.sessionId,
        projectId: project.id,
        projectName: project.name,
        ticketId: parsed.data.ticketId ?? null,
        customerEmail: parsed.data.customerEmail ?? null,
        customerName: parsed.data.customerName ?? null,
        subject: parsed.data.subject ?? null,
        draftText: parsed.data.draftText,
        isTyping: parsed.data.isTyping,
      });

      return { ok: true };
    },
  });

  app.get<{
    Params: { id: string };
    Querystring: { apiKey?: string };
  }>("/v1/public/tickets/:id/stream", {
    schema: {
      tags: ["Public / Widget"],
      summary: "Real-time SSE stream for customer widget (agent replies, typing indicator, status updates)",
    },
    handler: async (request, reply) => {
      const project = await resolveProjectFromRequest(request, reply);
      if (!project) return;

      const clientIp = extractClientIp(request);
      if (isIpBanned(clientIp)) {
        return reply.status(403).send({ error: "IP_BANNED" });
      }

      const [row] = await db
        .select({ ticketId: tickets.id })
        .from(tickets)
        .where(
          and(
            eq(tickets.id, request.params.id),
            eq(tickets.projectId, project.id),
            eq(tickets.ipAddress, clientIp),
            inArray(tickets.status, ["open", "in_progress", "waiting_customer"])
          )
        )
        .limit(1);

      if (!row) {
        return reply.status(404).send({ error: "NOT_FOUND" });
      }

      reply.hijack();
      const res = reply.raw;
      res.writeHead(200, {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
        "Access-Control-Allow-Origin": request.headers.origin ?? "*",
        "Access-Control-Allow-Credentials": "true",
      });

      const send = (payload: unknown) => {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      };

      const currentTyping = liveTypingHub.getAgentTyping(row.ticketId);
      if (currentTyping) {
        send({
          type: "agent_typing",
          isTyping: true,
          agentName: currentTyping.agentName,
        });
      }

      const unsubscribe = liveTypingHub.subscribeTicket(row.ticketId, send);
      const keepAlive = setInterval(() => {
        res.write(": ping\n\n");
      }, 20_000);

      request.raw.on("close", () => {
        clearInterval(keepAlive);
        unsubscribe();
        res.end();
      });
    },
  });
}
