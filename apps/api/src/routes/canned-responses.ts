import type { FastifyInstance } from "fastify";
import { desc, eq } from "drizzle-orm";
import { createCannedResponseSchema } from "@a-destek/shared";
import { db } from "../db/index.js";
import { cannedResponses } from "../db/schema.js";
import { authenticate } from "../middleware/auth.js";

export async function cannedResponseRoutes(app: FastifyInstance): Promise<void> {
  app.get("/v1/canned-responses", {
    preHandler: [authenticate],
    schema: { tags: ["Canned Responses"], summary: "List quick reply templates" },
    handler: async () => {
      const items = await db
        .select()
        .from(cannedResponses)
        .orderBy(desc(cannedResponses.createdAt));
      return { cannedResponses: items };
    },
  });

  app.post("/v1/canned-responses", {
    preHandler: [authenticate],
    schema: { tags: ["Canned Responses"], summary: "Create a quick reply template" },
    handler: async (request, reply) => {
      const parsed = createCannedResponseSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: "VALIDATION_ERROR",
          details: parsed.error.flatten(),
        });
      }

      const [created] = await db
        .insert(cannedResponses)
        .values({
          title: parsed.data.title.trim(),
          shortcut: parsed.data.shortcut.trim().toLowerCase(),
          body: parsed.data.body.trim(),
          createdById: request.user.sub,
        })
        .returning();

      return reply.status(201).send({ cannedResponse: created });
    },
  });

  app.delete<{ Params: { id: string } }>("/v1/canned-responses/:id", {
    preHandler: [authenticate],
    schema: { tags: ["Canned Responses"], summary: "Delete a quick reply template" },
    handler: async (request, reply) => {
      const [deleted] = await db
        .delete(cannedResponses)
        .where(eq(cannedResponses.id, request.params.id))
        .returning({ id: cannedResponses.id });

      if (!deleted) {
        return reply.status(404).send({ error: "NOT_FOUND" });
      }
      return { deleted: true };
    },
  });
}
