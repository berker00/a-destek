import fs from "node:fs";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { and, eq, inArray } from "drizzle-orm";
import {
  SAFE_FILE_EXTENSIONS,
  fileSharingConfigSchema,
} from "@a-destek/shared";
import { db } from "../db/index.js";
import {
  attachments,
  customers,
  departmentMembers,
  internalRequests,
  messages,
  projects,
  tickets,
} from "../db/schema.js";
import { inspectStoredFile } from "../lib/file-inspector.js";
import { extractClientIp, isIpBanned } from "../lib/client-security.js";
import { createRateLimitHook } from "../lib/security-guards.js";
import {
  UploadSecurityError,
  buildSafeDownloadName,
  getActiveFileSharingConfig,
  isInlinePreviewableImage,
  resolveSafeStoredFilePath,
  saveFileSharingConfig,
  validateAndStoreFile,
} from "../lib/uploads.js";
import { authenticate, requireAdmin } from "../middleware/auth.js";

async function resolvePublicProject(
  request: FastifyRequest,
  reply: FastifyReply
) {
  const headerKey = request.headers["x-adestek-key"];
  const queryKey = (request.query as Record<string, string | undefined>)?.apiKey;
  const apiKey =
    (typeof headerKey === "string" ? headerKey : undefined) || queryKey;

  if (!apiKey) {
    reply.status(401).send({ error: "MISSING_API_KEY" });
    return null;
  }

  const [project] = await db
    .select()
    .from(projects)
    .where(eq(projects.apiKey, apiKey.trim()))
    .limit(1);

  if (!project) {
    reply.status(401).send({ error: "INVALID_API_KEY" });
    return null;
  }
  return project;
}

async function canDepartmentStaffAccessAttachment(
  userId: string,
  record: {
    ticketId: string | null;
    internalRequestId: string | null;
  }
): Promise<boolean> {
  const memberships = await db
    .select({ departmentId: departmentMembers.departmentId })
    .from(departmentMembers)
    .where(eq(departmentMembers.userId, userId));
  const deptIds = memberships.map((m) => m.departmentId);

  if (record.internalRequestId) {
    const [reqRow] = await db
      .select({
        departmentId: internalRequests.departmentId,
        requesterId: internalRequests.requesterId,
      })
      .from(internalRequests)
      .where(eq(internalRequests.id, record.internalRequestId))
      .limit(1);
    if (!reqRow) return false;
    return reqRow.requesterId === userId || deptIds.includes(reqRow.departmentId);
  }

  if (record.ticketId) {
    if (deptIds.length === 0) return false;
    const [linked] = await db
      .select({ id: internalRequests.id })
      .from(internalRequests)
      .where(
        and(
          eq(internalRequests.linkedTicketId, record.ticketId),
          inArray(internalRequests.departmentId, deptIds)
        )
      )
      .limit(1);
    return Boolean(linked);
  }

  return false;
}

function sendSafeStoredFile(
  reply: FastifyReply,
  record: {
    originalName: string;
    storageName: string;
    extension: string;
    mimeType: string;
  },
  forceDownload: boolean
) {
  const filePath = resolveSafeStoredFilePath(record.storageName);
  if (!filePath) {
    return reply.status(404).send({ error: "FILE_NOT_FOUND" });
  }

  const isPdf = record.extension.toLowerCase() === "pdf";
  const allowInline =
    !forceDownload && (isInlinePreviewableImage(record.extension) || isPdf);
  const disposition = allowInline ? "inline" : "attachment";

  const safeDownloadName = buildSafeDownloadName(
    record.storageName,
    record.extension
  );

  const cspHeader =
    allowInline && isPdf
      ? "default-src 'none'; object-src 'self'; plugin-types application/pdf"
      : "default-src 'none'; sandbox";

  return reply
    .header("Content-Type", record.mimeType)
    .header("X-Content-Type-Options", "nosniff")
    .header("Content-Security-Policy", cspHeader)
    .header(
      "Content-Disposition",
      `${disposition}; filename="${safeDownloadName}"`
    )
    .header("Cache-Control", "private, max-age=3600")
    .send(fs.createReadStream(filePath));
}

export async function attachmentRoutes(app: FastifyInstance): Promise<void> {
  // Admin: read file sharing policy
  app.get("/v1/settings/file-sharing", {
    preHandler: [authenticate],
    schema: {
      tags: ["Settings"],
      summary: "Get file sharing security settings and allowed extensions",
    },
    handler: async () => ({
      config: getActiveFileSharingConfig(),
      safeExtensionsCatalog: SAFE_FILE_EXTENSIONS,
    }),
  });

  // Admin: update file sharing policy
  app.put("/v1/settings/file-sharing", {
    preHandler: [requireAdmin],
    schema: {
      tags: ["Settings"],
      summary: "Update file sharing policy (enable/disable, size limit, allowed extensions)",
    },
    handler: async (request, reply) => {
      const parsed = fileSharingConfigSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: "VALIDATION_ERROR",
          details: parsed.error.flatten(),
        });
      }
      const saved = await saveFileSharingConfig(parsed.data);
      return { config: saved };
    },
  });

  // Agent upload
  app.post("/v1/uploads", {
    preHandler: [authenticate],
    schema: {
      tags: ["Attachments"],
      summary: "Upload a validated file attachment as a support agent",
    },
    handler: async (request, reply) => {
      const config = getActiveFileSharingConfig();
      if (!config.enabled || !config.allowAgentUploads) {
        return reply.status(403).send({
          error: "FILE_SHARING_DISABLED",
          message: "File uploads are currently disabled by administrator settings.",
        });
      }

      const file = await request.file();
      if (!file) {
        return reply.status(400).send({
          error: "NO_FILE",
          message: "No file provided in multipart payload.",
        });
      }

      try {
        const buffer = await file.toBuffer();
        const stored = validateAndStoreFile(buffer, file.filename, config);

        const [record] = await db
          .insert(attachments)
          .values({
            uploaderType: "agent",
            originalName: stored.safeDisplayName,
            storageName: stored.storageName,
            extension: stored.extension,
            mimeType: stored.mimeType,
            sizeBytes: stored.sizeBytes,
            sha256: stored.sha256,
          })
          .returning({
            id: attachments.id,
            originalName: attachments.originalName,
            extension: attachments.extension,
            mimeType: attachments.mimeType,
            sizeBytes: attachments.sizeBytes,
            createdAt: attachments.createdAt,
          });

        return reply.status(201).send({ attachment: record });
      } catch (err) {
        if (err instanceof UploadSecurityError) {
          return reply.status(err.statusCode).send({
            error: err.code,
            message: err.message,
          });
        }
        throw err;
      }
    },
  });

  // Agent secure download (accepts Bearer header or ?token= for <img> / direct download links)
  app.get<{
    Params: { id: string };
    Querystring: { token?: string; download?: string };
  }>("/v1/attachments/:id/download", {
    schema: {
      tags: ["Attachments"],
      summary: "Download or preview an attachment as an authenticated agent",
    },
    handler: async (request, reply) => {
      const authHeader = request.headers.authorization;
      const bearer = authHeader?.startsWith("Bearer ")
        ? authHeader.slice(7)
        : undefined;
      const token = bearer || request.query.token;

      if (!token) {
        return reply.status(401).send({ error: "UNAUTHORIZED" });
      }
      let jwtUser: { sub: string; role: string };
      try {
        jwtUser = await app.jwt.verify<{ sub: string; role: string }>(token);
      } catch {
        return reply.status(401).send({ error: "UNAUTHORIZED" });
      }

      const [record] = await db
        .select()
        .from(attachments)
        .where(eq(attachments.id, request.params.id))
        .limit(1);

      if (!record) {
        return reply.status(404).send({ error: "NOT_FOUND" });
      }

      if (jwtUser.role === "department_staff") {
        const allowed = await canDepartmentStaffAccessAttachment(
          jwtUser.sub,
          record
        );
        if (!allowed) {
          return reply.status(403).send({ error: "FORBIDDEN" });
        }
      }

      return sendSafeStoredFile(reply, record, request.query.download === "1");
    },
  });

  // Agent in-app file inspection (all 13 safe formats)
  app.get<{ Params: { id: string } }>("/v1/attachments/:id/inspect", {
    preHandler: [authenticate],
    schema: {
      tags: ["Attachments"],
      summary: "Inspect any supported attachment safely without downloading",
    },
    handler: async (request, reply) => {
      const [record] = await db
        .select()
        .from(attachments)
        .where(eq(attachments.id, request.params.id))
        .limit(1);

      if (!record) {
        return reply.status(404).send({ error: "NOT_FOUND" });
      }

      if (request.user.role === "department_staff") {
        const allowed = await canDepartmentStaffAccessAttachment(
          request.user.sub,
          record
        );
        if (!allowed) {
          return reply.status(403).send({ error: "FORBIDDEN" });
        }
      }

      const filePath = resolveSafeStoredFilePath(record.storageName);
      if (!filePath) {
        return reply.status(404).send({ error: "FILE_NOT_FOUND" });
      }

      const inspection = inspectStoredFile(filePath, record.extension);
      return {
        attachment: {
          id: record.id,
          originalName: buildSafeDownloadName(
            record.storageName,
            record.extension
          ),
          extension: record.extension,
          mimeType: record.mimeType,
          sizeBytes: record.sizeBytes,
        },
        inspection,
      };
    },
  });

  // Public (Customer Widget) upload
  const publicUploadRateLimit = createRateLimitHook({
    bucket: "pub_upload",
    max: 15,
    windowMs: 5 * 60 * 1000,
  });

  app.post("/v1/public/uploads", {
    preHandler: [publicUploadRateLimit],
    schema: {
      tags: ["Public / Widget"],
      summary: "Upload a validated file attachment from the customer widget",
    },
    handler: async (request, reply) => {
      const project = await resolvePublicProject(request, reply);
      if (!project) return;

      if (isIpBanned(extractClientIp(request))) {
        return reply.status(403).send({
          error: "IP_BANNED",
          message: "Access to support has been restricted for your IP address.",
        });
      }

      const config = getActiveFileSharingConfig();
      if (!config.enabled || !config.allowCustomerUploads) {
        return reply.status(403).send({
          error: "FILE_SHARING_DISABLED",
          message: "File uploads are currently disabled.",
        });
      }

      const file = await request.file();
      if (!file) {
        return reply.status(400).send({
          error: "NO_FILE",
          message: "No file provided.",
        });
      }

      try {
        const buffer = await file.toBuffer();
        const stored = validateAndStoreFile(buffer, file.filename, config);

        const [record] = await db
          .insert(attachments)
          .values({
            projectId: project.id,
            uploaderType: "customer",
            originalName: stored.safeDisplayName,
            storageName: stored.storageName,
            extension: stored.extension,
            mimeType: stored.mimeType,
            sizeBytes: stored.sizeBytes,
            sha256: stored.sha256,
          })
          .returning({
            id: attachments.id,
            originalName: attachments.originalName,
            extension: attachments.extension,
            mimeType: attachments.mimeType,
            sizeBytes: attachments.sizeBytes,
            createdAt: attachments.createdAt,
          });

        return reply.status(201).send({ attachment: record });
      } catch (err) {
        if (err instanceof UploadSecurityError) {
          return reply.status(err.statusCode).send({
            error: err.code,
            message: err.message,
          });
        }
        throw err;
      }
    },
  });

  // Public (Customer Widget) secure download — strictly IP-scoped to active tickets
  app.get<{
    Params: { id: string };
    Querystring: { apiKey?: string; download?: string };
  }>("/v1/public/attachments/:id", {
    schema: {
      tags: ["Public / Widget"],
      summary: "Securely download an attachment belonging to the caller IP active ticket",
    },
    handler: async (request, reply) => {
      const project = await resolvePublicProject(request, reply);
      if (!project) return;

      const clientIp = extractClientIp(request);
      if (isIpBanned(clientIp)) {
        return reply.status(403).send({ error: "IP_BANNED" });
      }

      const [row] = await db
        .select({
          attachment: attachments,
          ticketStatus: tickets.status,
        })
        .from(attachments)
        .innerJoin(tickets, eq(attachments.ticketId, tickets.id))
        .where(
          and(
            eq(attachments.id, request.params.id),
            eq(tickets.projectId, project.id),
            eq(tickets.ipAddress, clientIp)
          )
        )
        .limit(1);

      if (
        !row ||
        row.attachment.isInternalNote ||
        row.ticketStatus === "closed" ||
        row.ticketStatus === "resolved"
      ) {
        return reply.status(404).send({ error: "NOT_FOUND" });
      }

      return sendSafeStoredFile(
        reply,
        row.attachment,
        request.query.download === "1"
      );
    },
  });

  // Public (Customer Widget) in-app file inspection — strictly IP-scoped to active tickets
  app.get<{
    Params: { id: string };
    Querystring: { apiKey?: string };
  }>("/v1/public/attachments/:id/inspect", {
    schema: {
      tags: ["Public / Widget"],
      summary: "Inspect a customer active ticket attachment safely in-app without downloading",
    },
    handler: async (request, reply) => {
      const project = await resolvePublicProject(request, reply);
      if (!project) return;

      const clientIp = extractClientIp(request);
      if (isIpBanned(clientIp)) {
        return reply.status(403).send({ error: "IP_BANNED" });
      }

      const [row] = await db
        .select({
          attachment: attachments,
          ticketStatus: tickets.status,
        })
        .from(attachments)
        .innerJoin(tickets, eq(attachments.ticketId, tickets.id))
        .where(
          and(
            eq(attachments.id, request.params.id),
            eq(tickets.projectId, project.id),
            eq(tickets.ipAddress, clientIp)
          )
        )
        .limit(1);

      if (
        !row ||
        row.attachment.isInternalNote ||
        row.ticketStatus === "closed" ||
        row.ticketStatus === "resolved"
      ) {
        return reply.status(404).send({ error: "NOT_FOUND" });
      }

      const filePath = resolveSafeStoredFilePath(row.attachment.storageName);
      if (!filePath) {
        return reply.status(404).send({ error: "FILE_NOT_FOUND" });
      }

      const inspection = inspectStoredFile(filePath, row.attachment.extension);
      return {
        attachment: {
          id: row.attachment.id,
          originalName: buildSafeDownloadName(
            row.attachment.storageName,
            row.attachment.extension
          ),
          extension: row.attachment.extension,
          mimeType: row.attachment.mimeType,
          sizeBytes: row.attachment.sizeBytes,
        },
        inspection,
      };
    },
  });
}
