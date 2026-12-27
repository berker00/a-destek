import type { FastifyInstance } from "fastify";
import {
  and,
  asc,
  count,
  desc,
  eq,
  inArray,
  isNull,
  ne,
  or,
} from "drizzle-orm";
import { checkResourceLimit } from "@a-destek/licensing";
import {
  assignDepartmentMemberSchema,
  createDepartmentSchema,
  createInternalRequestSchema,
  internalMessageSchema,
  updateInternalRequestSchema,
} from "@a-destek/shared";
import { db } from "../db/index.js";
import {
  attachments,
  customers,
  departmentMembers,
  departments,
  internalMessages,
  internalRequestArchives,
  internalRequests,
  projects,
  tickets,
  users,
} from "../db/schema.js";
import { slugify } from "../lib/crypto.js";
import {
  archiveInternalConversation,
  loadInternalConversation,
  loadTicketConversation,
  restoreInternalConversation,
} from "../lib/archive-service.js";
import { getActiveLicenseState } from "../lib/license-service.js";
import { liveTypingHub } from "../lib/live-typing.js";
import { buildSafeDownloadName } from "../lib/uploads.js";
import { authenticate, requireAdmin } from "../middleware/auth.js";

export async function internalRoutes(app: FastifyInstance): Promise<void> {
  // List all departments with their assigned staff members
  app.get("/v1/departments", {
    preHandler: [authenticate],
    schema: {
      tags: ["Internal Desk"],
      summary: "List internal departments and assigned staff members",
    },
    handler: async () => {
      const [deptRows, memberRows] = await Promise.all([
        db.select().from(departments).orderBy(asc(departments.name)),
        db
          .select({
            departmentId: departmentMembers.departmentId,
            userId: users.id,
            name: users.name,
            email: users.email,
            role: users.role,
          })
          .from(departmentMembers)
          .innerJoin(users, eq(departmentMembers.userId, users.id)),
      ]);

      const membersByDept = new Map<
        string,
        Array<{ id: string; name: string; email: string; role: string }>
      >();
      for (const m of memberRows) {
        const list = membersByDept.get(m.departmentId) ?? [];
        list.push({
          id: m.userId,
          name: m.name,
          email: m.email,
          role: m.role,
        });
        membersByDept.set(m.departmentId, list);
      }

      return {
        departments: deptRows.map((d) => ({
          ...d,
          members: membersByDept.get(d.id) ?? [],
        })),
      };
    },
  });

  // Create a department (enforces maxDepartments license limit)
  app.post("/v1/departments", {
    preHandler: [requireAdmin],
    schema: {
      tags: ["Internal Desk"],
      summary: "Create a new internal department (subject to license quota)",
    },
    handler: async (request, reply) => {
      const parsed = createDepartmentSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: "VALIDATION_ERROR",
          details: parsed.error.flatten(),
        });
      }

      const license = getActiveLicenseState();
      const [{ total }] = await db.select({ total: count() }).from(departments);
      const limitCheck = checkResourceLimit(license, "maxDepartments", total);
      if (!limitCheck.allowed) {
        return reply.status(402).send({
          error: "LIMIT_EXCEEDED",
          resource: "maxDepartments",
          limit: limitCheck.limit,
          message: `Current plan allows up to ${limitCheck.limit} department(s). Activate a Pro Lifetime or Agency Lifetime license to create more departments.`,
        });
      }

      const [created] = await db
        .insert(departments)
        .values({
          name: parsed.data.name.trim(),
          slug: slugify(parsed.data.name),
          description: parsed.data.description?.trim() || null,
        })
        .returning();

      return reply.status(201).send({
        department: {
          ...created,
          members: [],
        },
      });
    },
  });

  app.delete<{ Params: { id: string } }>("/v1/departments/:id", {
    preHandler: [requireAdmin],
    schema: { tags: ["Internal Desk"], summary: "Delete an internal department" },
    handler: async (request, reply) => {
      const [deleted] = await db
        .delete(departments)
        .where(eq(departments.id, request.params.id))
        .returning({ id: departments.id });
      if (!deleted) {
        return reply.status(404).send({ error: "NOT_FOUND" });
      }
      return { deleted: true };
    },
  });

  // Assign user to a department
  app.post<{ Params: { id: string } }>("/v1/departments/:id/members", {
    preHandler: [requireAdmin],
    schema: {
      tags: ["Internal Desk"],
      summary: "Assign a staff member to an internal department",
    },
    handler: async (request, reply) => {
      const parsed = assignDepartmentMemberSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: "VALIDATION_ERROR",
          details: parsed.error.flatten(),
        });
      }

      await db
        .insert(departmentMembers)
        .values({
          departmentId: request.params.id,
          userId: parsed.data.userId,
        })
        .onConflictDoNothing();

      return reply.status(201).send({ assigned: true });
    },
  });

  // Remove user from a department
  app.delete<{ Params: { id: string; userId: string } }>(
    "/v1/departments/:id/members/:userId",
    {
      preHandler: [requireAdmin],
      schema: {
        tags: ["Internal Desk"],
        summary: "Remove a staff member from an internal department",
      },
      handler: async (request) => {
        await db
          .delete(departmentMembers)
          .where(
            and(
              eq(departmentMembers.departmentId, request.params.id),
              eq(departmentMembers.userId, request.params.userId)
            )
          );
        return { removed: true };
      },
    }
  );

  // List internal consultation requests
  app.get<{
    Querystring: {
      view?: "active" | "archived" | "all";
      departmentId?: string;
      status?: string;
      linkedTicketId?: string;
    };
  }>("/v1/internal-requests", {
    preHandler: [authenticate],
    schema: {
      tags: ["Internal Desk"],
      summary: "List internal department requests and ticket consultations",
    },
    handler: async (request) => {
      const { view, departmentId, status, linkedTicketId } = request.query;
      const scopeConditions = [];

      // Strictly scope department_staff to their assigned departments or own requests
      if (request.user.role === "department_staff") {
        const myDepts = await db
          .select({ departmentId: departmentMembers.departmentId })
          .from(departmentMembers)
          .where(eq(departmentMembers.userId, request.user.sub));
        const deptIds = myDepts.map((d) => d.departmentId);

        if (deptIds.length > 0) {
          scopeConditions.push(
            or(
              inArray(internalRequests.departmentId, deptIds),
              eq(internalRequests.requesterId, request.user.sub)
            )!
          );
        } else {
          scopeConditions.push(eq(internalRequests.requesterId, request.user.sub));
        }
      }

      const conditions = [...scopeConditions];

      if (departmentId && departmentId !== "all") {
        conditions.push(eq(internalRequests.departmentId, departmentId));
      }
      if (linkedTicketId) {
        conditions.push(eq(internalRequests.linkedTicketId, linkedTicketId));
      }

      if (status && status !== "all") {
        conditions.push(eq(internalRequests.status, status));
      } else if (!linkedTicketId) {
        if (view === "archived") {
          conditions.push(eq(internalRequests.status, "closed"));
        } else if (view !== "all") {
          conditions.push(ne(internalRequests.status, "closed"));
        }
      }

      const [rows, allScopedStatuses] = await Promise.all([
        db
          .select({
            id: internalRequests.id,
            requestNumber: internalRequests.requestNumber,
            subject: internalRequests.subject,
            status: internalRequests.status,
            priority: internalRequests.priority,
            linkedTicketId: internalRequests.linkedTicketId,
            createdAt: internalRequests.createdAt,
            updatedAt: internalRequests.updatedAt,
            department: {
              id: departments.id,
              name: departments.name,
              slug: departments.slug,
            },
            requester: {
              id: users.id,
              name: users.name,
              email: users.email,
              role: users.role,
            },
          })
          .from(internalRequests)
          .innerJoin(departments, eq(internalRequests.departmentId, departments.id))
          .innerJoin(users, eq(internalRequests.requesterId, users.id))
          .where(conditions.length > 0 ? and(...conditions) : undefined)
          .orderBy(desc(internalRequests.updatedAt))
          .limit(100),
        db
          .select({ status: internalRequests.status })
          .from(internalRequests)
          .where(
            scopeConditions.length > 0 ? and(...scopeConditions) : undefined
          ),
      ]);

      let activeCount = 0;
      let archivedCount = 0;
      for (const s of allScopedStatuses) {
        if (s.status === "closed") archivedCount += 1;
        else activeCount += 1;
      }

      // Attach linked ticket numbers and latest message preview
      const ticketIds = rows
        .map((r) => r.linkedTicketId)
        .filter((id): id is string => Boolean(id));
      const linkedTicketMap = new Map<
        string,
        { id: string; ticketNumber: number; subject: string }
      >();
      if (ticketIds.length > 0) {
        const tRows = await db
          .select({
            id: tickets.id,
            ticketNumber: tickets.ticketNumber,
            subject: tickets.subject,
          })
          .from(tickets)
          .where(inArray(tickets.id, ticketIds));
        for (const t of tRows) {
          linkedTicketMap.set(t.id, t);
        }
      }

      const reqIds = rows.map((r) => r.id);
      const msgCountMap = new Map<string, number>();
      const lastMsgMap = new Map<
        string,
        { senderName: string; body: string; createdAt: Date }
      >();
      if (reqIds.length > 0) {
        const [msgs, archivedRows] = await Promise.all([
          db
            .select()
            .from(internalMessages)
            .where(inArray(internalMessages.requestId, reqIds))
            .orderBy(asc(internalMessages.createdAt)),
          db
            .select({
              requestId: internalRequestArchives.requestId,
              messageCount: internalRequestArchives.messageCount,
            })
            .from(internalRequestArchives)
            .where(inArray(internalRequestArchives.requestId, reqIds)),
        ]);
        for (const m of msgs) {
          msgCountMap.set(m.requestId, (msgCountMap.get(m.requestId) ?? 0) + 1);
          lastMsgMap.set(m.requestId, {
            senderName: m.senderName,
            body: m.body,
            createdAt: m.createdAt,
          });
        }
        for (const a of archivedRows) {
          if (!msgCountMap.has(a.requestId)) {
            msgCountMap.set(a.requestId, a.messageCount);
          }
        }
      }

      return {
        requests: rows.map((r) => ({
          ...r,
          linkedTicket: r.linkedTicketId
            ? linkedTicketMap.get(r.linkedTicketId) ?? null
            : null,
          messageCount: msgCountMap.get(r.id) ?? 0,
          lastMessage: lastMsgMap.get(r.id) ?? null,
        })),
        counts: {
          active: activeCount,
          archived: archivedCount,
        },
      };
    },
  });

  // Create internal request or ticket-linked department consultation
  app.post("/v1/internal-requests", {
    preHandler: [authenticate],
    schema: {
      tags: ["Internal Desk"],
      summary: "Create a new internal department consultation or standalone request",
    },
    handler: async (request, reply) => {
      const parsed = createInternalRequestSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: "VALIDATION_ERROR",
          details: parsed.error.flatten(),
        });
      }

      const [dept] = await db
        .select({ id: departments.id })
        .from(departments)
        .where(eq(departments.id, parsed.data.departmentId))
        .limit(1);

      if (!dept) {
        return reply.status(404).send({
          error: "DEPARTMENT_NOT_FOUND",
          message: "Target department does not exist.",
        });
      }

      const [created] = await db
        .insert(internalRequests)
        .values({
          departmentId: parsed.data.departmentId,
          requesterId: request.user.sub,
          linkedTicketId: parsed.data.linkedTicketId ?? null,
          subject: parsed.data.subject.trim(),
          priority: parsed.data.priority,
          status: "open",
        })
        .returning();

      const [firstMsg] = await db
        .insert(internalMessages)
        .values({
          requestId: created.id,
          senderUserId: request.user.sub,
          senderName: request.user.name,
          senderRole: request.user.role,
          body: parsed.data.body.trim(),
        })
        .returning();

      liveTypingHub.emitInternalEvent(
        created.id,
        created.departmentId,
        created.linkedTicketId,
        "created"
      );

      return reply.status(201).send({
        request: created,
        message: firstMsg,
      });
    },
  });

  // Get single internal request detail + messages + read-only linked customer ticket context
  app.get<{ Params: { id: string } }>("/v1/internal-requests/:id", {
    preHandler: [authenticate],
    schema: {
      tags: ["Internal Desk"],
      summary: "Get internal request thread and read-only customer ticket context",
    },
    handler: async (request, reply) => {
      const [row] = await db
        .select({
          id: internalRequests.id,
          requestNumber: internalRequests.requestNumber,
          subject: internalRequests.subject,
          status: internalRequests.status,
          priority: internalRequests.priority,
          assigneeId: internalRequests.assigneeId,
          linkedTicketId: internalRequests.linkedTicketId,
          createdAt: internalRequests.createdAt,
          updatedAt: internalRequests.updatedAt,
          department: {
            id: departments.id,
            name: departments.name,
            slug: departments.slug,
          },
          requester: {
            id: users.id,
            name: users.name,
            email: users.email,
            role: users.role,
          },
        })
        .from(internalRequests)
        .innerJoin(departments, eq(internalRequests.departmentId, departments.id))
        .innerJoin(users, eq(internalRequests.requesterId, users.id))
        .where(eq(internalRequests.id, request.params.id))
        .limit(1);

      if (!row) {
        return reply.status(404).send({ error: "NOT_FOUND" });
      }

      // Access check for department_staff
      if (
        request.user.role === "department_staff" &&
        row.requester.id !== request.user.sub
      ) {
        const [membership] = await db
          .select({ id: departmentMembers.id })
          .from(departmentMembers)
          .where(
            and(
              eq(departmentMembers.departmentId, row.department.id),
              eq(departmentMembers.userId, request.user.sub)
            )
          )
          .limit(1);
        if (!membership) {
          return reply.status(403).send({ error: "FORBIDDEN" });
        }
      }

      let linkedTicket: {
        id: string;
        ticketNumber: number;
        subject: string;
        status: string;
        projectName: string;
        customerName: string | null;
        customerEmail: string;
        messages: Array<{
          id: string;
          senderType: string;
          senderName: string;
          body: string;
          isInternalNote: boolean;
          createdAt: Date;
          attachments: Array<{
            id: string;
            originalName: string;
            extension: string;
            mimeType: string;
            sizeBytes: number;
          }>;
        }>;
      } | null = null;

      if (row.linkedTicketId) {
        const [t] = await db
          .select({
            id: tickets.id,
            ticketNumber: tickets.ticketNumber,
            subject: tickets.subject,
            status: tickets.status,
            projectName: projects.name,
            customerName: customers.name,
            customerEmail: customers.email,
          })
          .from(tickets)
          .innerJoin(projects, eq(tickets.projectId, projects.id))
          .innerJoin(customers, eq(tickets.customerId, customers.id))
          .where(eq(tickets.id, row.linkedTicketId))
          .limit(1);

        if (t) {
          const conv = await loadTicketConversation(t.id, true);
          linkedTicket = {
            ...t,
            messages: conv.messages.map((m) => ({
              id: m.id,
              senderType: m.senderType,
              senderName: m.senderName,
              body: m.body,
              isInternalNote: m.isInternalNote,
              createdAt: new Date(m.createdAt),
              attachments: m.attachments,
            })),
          };
        }
      }

      const conv = await loadInternalConversation(row.id);

      return {
        request: {
          ...row,
          linkedTicket,
        },
        messages: conv.messages,
        isArchived: conv.isArchived,
      };
    },
  });

  // Update internal request status / priority / assignee (auto-archives on close, restores on reopen)
  app.patch<{ Params: { id: string } }>("/v1/internal-requests/:id", {
    preHandler: [authenticate],
    schema: {
      tags: ["Internal Desk"],
      summary: "Update internal request status, priority, or assignee",
    },
    handler: async (request, reply) => {
      const parsed = updateInternalRequestSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: "VALIDATION_ERROR",
          details: parsed.error.flatten(),
        });
      }

      const [existing] = await db
        .select()
        .from(internalRequests)
        .where(eq(internalRequests.id, request.params.id))
        .limit(1);

      if (!existing) {
        return reply.status(404).send({ error: "NOT_FOUND" });
      }

      if (
        request.user.role === "department_staff" &&
        existing.requesterId !== request.user.sub
      ) {
        const [membership] = await db
          .select({ id: departmentMembers.id })
          .from(departmentMembers)
          .where(
            and(
              eq(departmentMembers.departmentId, existing.departmentId),
              eq(departmentMembers.userId, request.user.sub)
            )
          )
          .limit(1);
        if (!membership) {
          return reply.status(403).send({ error: "FORBIDDEN" });
        }
      }

      const [updated] = await db
        .update(internalRequests)
        .set({
          ...parsed.data,
          updatedAt: new Date(),
        })
        .where(eq(internalRequests.id, request.params.id))
        .returning();

      if (parsed.data.status === "closed") {
        await archiveInternalConversation(updated.id);
      } else if (
        parsed.data.status === "open" ||
        parsed.data.status === "in_progress" ||
        parsed.data.status === "answered"
      ) {
        await restoreInternalConversation(updated.id);
      }

      liveTypingHub.emitInternalEvent(
        updated.id,
        updated.departmentId,
        updated.linkedTicketId,
        "updated"
      );

      return { request: updated };
    },
  });

  // Post internal message strictly between internal staff (never sent to external customer!)
  app.post<{ Params: { id: string } }>("/v1/internal-requests/:id/messages", {
    preHandler: [authenticate],
    schema: {
      tags: ["Internal Desk"],
      summary: "Reply to an internal consultation (strictly staff-to-staff)",
    },
    handler: async (request, reply) => {
      const parsed = internalMessageSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: "VALIDATION_ERROR",
          details: parsed.error.flatten(),
        });
      }

      const [reqRow] = await db
        .select()
        .from(internalRequests)
        .where(eq(internalRequests.id, request.params.id))
        .limit(1);

      if (!reqRow) {
        return reply.status(404).send({ error: "NOT_FOUND" });
      }

      // Check membership if department_staff
      if (
        request.user.role === "department_staff" &&
        reqRow.requesterId !== request.user.sub
      ) {
        const [membership] = await db
          .select({ id: departmentMembers.id })
          .from(departmentMembers)
          .where(
            and(
              eq(departmentMembers.departmentId, reqRow.departmentId),
              eq(departmentMembers.userId, request.user.sub)
            )
          )
          .limit(1);
        if (!membership) {
          return reply.status(403).send({ error: "FORBIDDEN" });
        }
      }

      if (reqRow.status === "closed") {
        return reply.status(409).send({
          error: "INTERNAL_REQUEST_CLOSED",
          message:
            "This internal request is closed and archived. Reopen it to send new replies.",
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

      const [msg] = await db
        .insert(internalMessages)
        .values({
          requestId: reqRow.id,
          senderUserId: request.user.sub,
          senderName: request.user.name,
          senderRole: request.user.role,
          body: trimmedBody,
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
        const rows = await db
          .update(attachments)
          .set({
            internalRequestId: reqRow.id,
            internalMessageId: msg.id,
          })
          .where(
            and(
              inArray(attachments.id, attachmentIds),
              eq(attachments.uploaderType, "agent"),
              isNull(attachments.messageId),
              isNull(attachments.internalMessageId)
            )
          )
          .returning({
            id: attachments.id,
            storageName: attachments.storageName,
            extension: attachments.extension,
            mimeType: attachments.mimeType,
            sizeBytes: attachments.sizeBytes,
          });
        linkedAttachments = rows.map((r) => ({
          id: r.id,
          originalName: buildSafeDownloadName(r.storageName, r.extension),
          extension: r.extension,
          mimeType: r.mimeType,
          sizeBytes: r.sizeBytes,
        }));
      }

      // If someone other than the requester replies (e.g. Accounting staff), mark as 'answered'
      const nextStatus =
        reqRow.requesterId !== request.user.sub &&
        (reqRow.status === "open" || reqRow.status === "in_progress")
          ? "answered"
          : reqRow.status;

      await db
        .update(internalRequests)
        .set({
          status: nextStatus,
          assigneeId:
            reqRow.assigneeId ??
            (reqRow.requesterId !== request.user.sub
              ? request.user.sub
              : null),
          updatedAt: new Date(),
        })
        .where(eq(internalRequests.id, reqRow.id));

      liveTypingHub.emitInternalEvent(
        reqRow.id,
        reqRow.departmentId,
        reqRow.linkedTicketId,
        "replied"
      );

      return reply
        .status(201)
        .send({ message: { ...msg, attachments: linkedAttachments } });
    },
  });
}
