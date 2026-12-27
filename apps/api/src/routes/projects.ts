import type { FastifyInstance } from "fastify";
import { count, desc, eq } from "drizzle-orm";
import { checkResourceLimit, hasFeature } from "@a-destek/licensing";
import { createProjectSchema, updateProjectSchema } from "@a-destek/shared";
import { db } from "../db/index.js";
import { projects } from "../db/schema.js";
import { generateApiKey, slugify } from "../lib/crypto.js";
import { getActiveLicenseState } from "../lib/license-service.js";
import { sanitizeCustomCss } from "../lib/security-guards.js";
import { authenticate, requireAdmin } from "../middleware/auth.js";

export async function projectRoutes(app: FastifyInstance): Promise<void> {
  app.get("/v1/projects", {
    preHandler: [authenticate],
    schema: { tags: ["Projects"], summary: "List all connected projects" },
    handler: async (request) => {
      const items = await db
        .select()
        .from(projects)
        .orderBy(desc(projects.createdAt));

      const isAdmin =
        request.user.role === "owner" || request.user.role === "admin";
      if (isAdmin) {
        return { projects: items };
      }

      // Redact sensitive HMAC/API secrets for non-admin roles
      return {
        projects: items.map((p) => ({
          ...p,
          apiKey: "",
          hmacSecret: "",
        })),
      };
    },
  });

  app.post("/v1/projects", {
    preHandler: [requireAdmin],
    schema: { tags: ["Projects"], summary: "Create a new project / website integration" },
    handler: async (request, reply) => {
      const parsed = createProjectSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: "VALIDATION_ERROR",
          details: parsed.error.flatten(),
        });
      }

      const license = getActiveLicenseState();
      const [{ total }] = await db.select({ total: count() }).from(projects);
      const limitCheck = checkResourceLimit(license, "maxProjects", total);
      if (!limitCheck.allowed) {
        return reply.status(402).send({
          error: "LIMIT_EXCEEDED",
          resource: "maxProjects",
          limit: limitCheck.limit,
          message: `Current plan allows up to ${limitCheck.limit} project(s). Activate a Pro or Agency Lifetime license to add more.`,
        });
      }

      if (parsed.data.hideBranding && !hasFeature(license, "white_label")) {
        return reply.status(402).send({
          error: "LICENSE_REQUIRED",
          feature: "white_label",
          message: "White-label branding removal requires a Pro Lifetime or Agency Lifetime license.",
        });
      }

      if (parsed.data.customCss && !hasFeature(license, "custom_css")) {
        return reply.status(402).send({
          error: "LICENSE_REQUIRED",
          feature: "custom_css",
          message: "Custom widget CSS requires an Agency Lifetime license.",
        });
      }

      const [created] = await db
        .insert(projects)
        .values({
          name: parsed.data.name.trim(),
          slug: slugify(parsed.data.name),
          domain: parsed.data.domain?.trim() || null,
          apiKey: generateApiKey("adk_live"),
          hmacSecret: generateApiKey("adk_hmac"),
          widgetPosition: parsed.data.widgetPosition,
          widgetLocale: parsed.data.widgetLocale,
          widgetTitle: parsed.data.widgetTitle,
          widgetGreeting: parsed.data.widgetGreeting,
          hideBranding: parsed.data.hideBranding,
          customCss: sanitizeCustomCss(parsed.data.customCss),
        })
        .returning();

      return reply.status(201).send({ project: created });
    },
  });

  app.patch<{ Params: { id: string } }>("/v1/projects/:id", {
    preHandler: [requireAdmin],
    schema: { tags: ["Projects"], summary: "Update project widget and branding settings" },
    handler: async (request, reply) => {
      const parsed = updateProjectSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: "VALIDATION_ERROR",
          details: parsed.error.flatten(),
        });
      }

      const license = getActiveLicenseState();
      if (parsed.data.hideBranding && !hasFeature(license, "white_label")) {
        return reply.status(402).send({
          error: "LICENSE_REQUIRED",
          feature: "white_label",
          message: "White-label branding removal requires a Pro Lifetime or Agency Lifetime license.",
        });
      }

      if (parsed.data.customCss && !hasFeature(license, "custom_css")) {
        return reply.status(402).send({
          error: "LICENSE_REQUIRED",
          feature: "custom_css",
          message: "Custom widget CSS requires an Agency Lifetime license.",
        });
      }

      const [updated] = await db
        .update(projects)
        .set({
          ...parsed.data,
          ...(parsed.data.customCss !== undefined
            ? { customCss: sanitizeCustomCss(parsed.data.customCss) }
            : {}),
          updatedAt: new Date(),
        })
        .where(eq(projects.id, request.params.id))
        .returning();

      if (!updated) {
        return reply.status(404).send({ error: "NOT_FOUND" });
      }

      return { project: updated };
    },
  });

  app.post<{ Params: { id: string } }>("/v1/projects/:id/rotate-keys", {
    preHandler: [requireAdmin],
    schema: { tags: ["Projects"], summary: "Rotate project API key and HMAC secret" },
    handler: async (request, reply) => {
      const [updated] = await db
        .update(projects)
        .set({
          apiKey: generateApiKey("adk_live"),
          hmacSecret: generateApiKey("adk_hmac"),
          updatedAt: new Date(),
        })
        .where(eq(projects.id, request.params.id))
        .returning();

      if (!updated) {
        return reply.status(404).send({ error: "NOT_FOUND" });
      }
      return { project: updated };
    },
  });

  app.delete<{ Params: { id: string } }>("/v1/projects/:id", {
    preHandler: [requireAdmin],
    schema: { tags: ["Projects"], summary: "Delete a project and its tickets" },
    handler: async (request, reply) => {
      const [deleted] = await db
        .delete(projects)
        .where(eq(projects.id, request.params.id))
        .returning({ id: projects.id });

      if (!deleted) {
        return reply.status(404).send({ error: "NOT_FOUND" });
      }
      return { deleted: true };
    },
  });
}
