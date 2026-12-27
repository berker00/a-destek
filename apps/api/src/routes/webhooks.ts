import type { FastifyInstance } from "fastify";
import { count, desc, eq } from "drizzle-orm";
import { checkResourceLimit } from "@a-destek/licensing";
import { createWebhookSchema } from "@a-destek/shared";
import { db } from "../db/index.js";
import { webhooks } from "../db/schema.js";
import { generateApiKey } from "../lib/crypto.js";
import { getActiveLicenseState } from "../lib/license-service.js";
import { validateWebhookTargetUrl } from "../lib/security-guards.js";
import { requireAdmin } from "../middleware/auth.js";

export async function webhookRoutes(app: FastifyInstance): Promise<void> {
  app.get("/v1/webhooks", {
    preHandler: [requireAdmin],
    schema: { tags: ["Webhooks"], summary: "List configured outgoing webhooks" },
    handler: async () => {
      const items = await db
        .select()
        .from(webhooks)
        .orderBy(desc(webhooks.createdAt));
      return { webhooks: items };
    },
  });

  app.post("/v1/webhooks", {
    preHandler: [requireAdmin],
    schema: { tags: ["Webhooks"], summary: "Register a signed outgoing webhook endpoint" },
    handler: async (request, reply) => {
      const parsed = createWebhookSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: "VALIDATION_ERROR",
          details: parsed.error.flatten(),
        });
      }

      const ssrfCheck = await validateWebhookTargetUrl(parsed.data.url);
      if (!ssrfCheck.ok) {
        return reply.status(400).send({
          error: "SSRF_BLOCKED",
          message: ssrfCheck.reason,
        });
      }

      const license = getActiveLicenseState();
      const [{ total }] = await db.select({ total: count() }).from(webhooks);
      const limitCheck = checkResourceLimit(license, "maxWebhooks", total);
      if (!limitCheck.allowed) {
        return reply.status(402).send({
          error: "LIMIT_EXCEEDED",
          resource: "maxWebhooks",
          limit: limitCheck.limit,
          message: `Current plan allows up to ${limitCheck.limit} webhook(s). Activate a Pro or Agency Lifetime license for unlimited webhooks.`,
        });
      }

      const [created] = await db
        .insert(webhooks)
        .values({
          projectId: parsed.data.projectId,
          url: parsed.data.url,
          secret: generateApiKey("adk_wh"),
          events: parsed.data.events,
          active: parsed.data.active,
        })
        .returning();

      return reply.status(201).send({ webhook: created });
    },
  });

  app.delete<{ Params: { id: string } }>("/v1/webhooks/:id", {
    preHandler: [requireAdmin],
    schema: { tags: ["Webhooks"], summary: "Delete a webhook endpoint" },
    handler: async (request, reply) => {
      const [deleted] = await db
        .delete(webhooks)
        .where(eq(webhooks.id, request.params.id))
        .returning({ id: webhooks.id });

      if (!deleted) {
        return reply.status(404).send({ error: "NOT_FOUND" });
      }
      return { deleted: true };
    },
  });
}
