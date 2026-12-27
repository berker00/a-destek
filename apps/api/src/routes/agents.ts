import type { FastifyInstance } from "fastify";
import { count, desc, eq } from "drizzle-orm";
import { checkResourceLimit } from "@a-destek/licensing";
import { createAgentSchema } from "@a-destek/shared";
import { db } from "../db/index.js";
import { users } from "../db/schema.js";
import { hashPassword } from "../lib/crypto.js";
import { getActiveLicenseState } from "../lib/license-service.js";
import { authenticate, requireAdmin } from "../middleware/auth.js";

export async function agentRoutes(app: FastifyInstance): Promise<void> {
  app.get("/v1/agents", {
    preHandler: [authenticate],
    schema: { tags: ["Team"], summary: "List all support agents" },
    handler: async () => {
      const list = await db
        .select({
          id: users.id,
          name: users.name,
          email: users.email,
          role: users.role,
          createdAt: users.createdAt,
        })
        .from(users)
        .orderBy(desc(users.createdAt));

      return { agents: list };
    },
  });

  app.post("/v1/agents", {
    preHandler: [requireAdmin],
    schema: { tags: ["Team"], summary: "Create a new support agent" },
    handler: async (request, reply) => {
      const parsed = createAgentSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: "VALIDATION_ERROR",
          details: parsed.error.flatten(),
        });
      }

      const license = getActiveLicenseState();
      const [{ total }] = await db.select({ total: count() }).from(users);
      const limitCheck = checkResourceLimit(license, "maxAgents", total);
      if (!limitCheck.allowed) {
        return reply.status(402).send({
          error: "LIMIT_EXCEEDED",
          resource: "maxAgents",
          limit: limitCheck.limit,
          message: `Current plan allows up to ${limitCheck.limit} agents. Activate a Pro or Agency Lifetime license for unlimited seats.`,
        });
      }

      const normalizedEmail = parsed.data.email.trim().toLowerCase();
      const existing = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, normalizedEmail))
        .limit(1);

      if (existing.length > 0) {
        return reply.status(409).send({
          error: "EMAIL_EXISTS",
          message: "An agent with this email already exists.",
        });
      }

      const [created] = await db
        .insert(users)
        .values({
          name: parsed.data.name.trim(),
          email: normalizedEmail,
          passwordHash: hashPassword(parsed.data.password),
          role: parsed.data.role,
        })
        .returning({
          id: users.id,
          name: users.name,
          email: users.email,
          role: users.role,
          createdAt: users.createdAt,
        });

      return reply.status(201).send({ agent: created });
    },
  });

  app.delete<{ Params: { id: string } }>("/v1/agents/:id", {
    preHandler: [requireAdmin],
    schema: { tags: ["Team"], summary: "Remove an agent" },
    handler: async (request, reply) => {
      if (request.params.id === request.user.sub) {
        return reply.status(400).send({
          error: "CANNOT_DELETE_SELF",
          message: "You cannot delete your own account.",
        });
      }

      const [target] = await db
        .select({ id: users.id, role: users.role })
        .from(users)
        .where(eq(users.id, request.params.id))
        .limit(1);

      if (!target) {
        return reply.status(404).send({ error: "NOT_FOUND" });
      }
      if (target.role === "owner") {
        return reply.status(403).send({
          error: "FORBIDDEN",
          message: "Owner account cannot be deleted.",
        });
      }

      await db.delete(users).where(eq(users.id, target.id));
      return { deleted: true };
    },
  });
}
