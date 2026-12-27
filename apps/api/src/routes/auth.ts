import type { FastifyInstance } from "fastify";
import { count, eq } from "drizzle-orm";
import { loginSchema, setupSchema, type UserRole } from "@a-destek/shared";
import { db } from "../db/index.js";
import { projects, users } from "../db/schema.js";
import {
  generateApiKey,
  hashPassword,
  slugify,
  verifyPassword,
} from "../lib/crypto.js";
import { getActiveLicenseState } from "../lib/license-service.js";
import { createRateLimitHook } from "../lib/security-guards.js";
import { authenticate } from "../middleware/auth.js";

const setupRateLimit = createRateLimitHook({
  bucket: "auth_setup",
  max: 5,
  windowMs: 15 * 60 * 1000,
});

const loginRateLimit = createRateLimitHook({
  bucket: "auth_login",
  max: 10,
  windowMs: 15 * 60 * 1000,
  keySuffix: (req) => {
    const body = req.body as { email?: unknown } | undefined;
    return typeof body?.email === "string"
      ? body.email.trim().toLowerCase().slice(0, 120)
      : "anon";
  },
});

export async function authRoutes(app: FastifyInstance): Promise<void> {
  app.get("/v1/auth/status", {
    schema: { tags: ["Auth"], summary: "Check initial setup status" },
    handler: async () => {
      const [{ total }] = await db.select({ total: count() }).from(users);
      return {
        needsSetup: total === 0,
      };
    },
  });

  app.post("/v1/auth/setup", {
    preHandler: [setupRateLimit],
    schema: { tags: ["Auth"], summary: "Create initial owner account and project" },
    handler: async (request, reply) => {
      const [{ total }] = await db.select({ total: count() }).from(users);
      if (total > 0) {
        return reply.status(409).send({
          error: "ALREADY_INITIALIZED",
          message: "Instance has already been set up.",
        });
      }

      const parsed = setupSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: "VALIDATION_ERROR",
          details: parsed.error.flatten(),
        });
      }

      const { name, email, password, projectName } = parsed.data;
      const normalizedEmail = email.trim().toLowerCase();

      const [owner] = await db
        .insert(users)
        .values({
          name: name.trim(),
          email: normalizedEmail,
          passwordHash: hashPassword(password),
          role: "owner",
        })
        .returning({
          id: users.id,
          name: users.name,
          email: users.email,
          role: users.role,
        });

      const [defaultProject] = await db
        .insert(projects)
        .values({
          name: projectName.trim(),
          slug: slugify(projectName),
          apiKey: generateApiKey("adk_live"),
          hmacSecret: generateApiKey("adk_hmac"),
        })
        .returning();

      const token = app.jwt.sign({
        sub: owner.id,
        email: owner.email,
        name: owner.name,
        role: owner.role as UserRole,
      });

      return reply.status(201).send({
        token,
        user: owner,
        project: defaultProject,
      });
    },
  });

  app.post("/v1/auth/login", {
    preHandler: [loginRateLimit],
    schema: { tags: ["Auth"], summary: "Authenticate agent or administrator" },
    handler: async (request, reply) => {
      const parsed = loginSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: "VALIDATION_ERROR",
          details: parsed.error.flatten(),
        });
      }

      const normalizedEmail = parsed.data.email.trim().toLowerCase();
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.email, normalizedEmail))
        .limit(1);

      if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
        return reply.status(401).send({
          error: "INVALID_CREDENTIALS",
          message: "Invalid email or password.",
        });
      }

      const token = app.jwt.sign({
        sub: user.id,
        email: user.email,
        name: user.name,
        role: user.role as UserRole,
      });

      return {
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
      };
    },
  });

  app.get("/v1/auth/me", {
    preHandler: [authenticate],
    schema: { tags: ["Auth"], summary: "Get authenticated profile and license" },
    handler: async (request) => {
      const [user] = await db
        .select({
          id: users.id,
          name: users.name,
          email: users.email,
          role: users.role,
          createdAt: users.createdAt,
        })
        .from(users)
        .where(eq(users.id, request.user.sub))
        .limit(1);

      return {
        user,
        license: getActiveLicenseState(),
      };
    },
  });
}
