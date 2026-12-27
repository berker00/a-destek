import type { FastifyInstance } from "fastify";
import { count } from "drizzle-orm";
import { buildFeatureStatusList } from "@a-destek/licensing";
import { activateLicenseSchema } from "@a-destek/shared";
import { db } from "../db/index.js";
import { departments, projects, users, webhooks } from "../db/schema.js";
import {
  activateLicenseKey,
  deactivateLicenseKey,
  getActiveLicenseState,
  getLicenseVerificationMeta,
  syncLicenseWithAuthority,
} from "../lib/license-service.js";
import { createRateLimitHook } from "../lib/security-guards.js";
import { authenticate, requireAdmin } from "../middleware/auth.js";

const activateRateLimit = createRateLimitHook({
  bucket: "license_activate",
  max: 10,
  windowMs: 15 * 60 * 1000,
});

export async function licenseRoutes(app: FastifyInstance): Promise<void> {
  app.get("/v1/license", {
    preHandler: [authenticate],
    schema: {
      tags: ["License"],
      summary: "Get license status, online verification state, features, and limits",
    },
    handler: async () => {
      const state = getActiveLicenseState();
      const verification = getLicenseVerificationMeta();
      const [[projectCount], [agentCount], [webhookCount], [deptCount]] =
        await Promise.all([
          db.select({ total: count() }).from(projects),
          db.select({ total: count() }).from(users),
          db.select({ total: count() }).from(webhooks),
          db.select({ total: count() }).from(departments),
        ]);

      return {
        license: state,
        verification,
        features: buildFeatureStatusList(state),
        usage: {
          projects: projectCount?.total ?? 0,
          agents: agentCount?.total ?? 0,
          webhooks: webhookCount?.total ?? 0,
          departments: deptCount?.total ?? 0,
        },
      };
    },
  });

  app.post("/v1/license/activate", {
    preHandler: [requireAdmin, activateRateLimit],
    schema: {
      tags: ["License"],
      summary: "Activate a signed lifetime license key with admin.adestek.atlasyazilim.org",
    },
    handler: async (request, reply) => {
      const parsed = activateLicenseSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: "VALIDATION_ERROR",
          details: parsed.error.flatten(),
        });
      }

      const hostHint =
        (typeof request.headers.origin === "string"
          ? request.headers.origin
          : null) || request.hostname;

      const result = await activateLicenseKey(parsed.data.licenseKey, hostHint);
      if (!result.ok) {
        return reply.status(result.httpStatus).send({
          error: result.reason,
          reason: result.reason,
          message: result.message,
        });
      }

      return {
        license: result.state,
        verification: result.verification,
        features: result.features,
      };
    },
  });

  app.post("/v1/license/sync", {
    preHandler: [requireAdmin],
    schema: {
      tags: ["License"],
      summary: "Immediately re-verify current license with admin.adestek.atlasyazilim.org",
    },
    handler: async (request) => {
      const hostHint =
        (typeof request.headers.origin === "string"
          ? request.headers.origin
          : null) || request.hostname;
      const { state, meta } = await syncLicenseWithAuthority(hostHint);
      return {
        license: state,
        verification: meta,
        features: buildFeatureStatusList(state),
      };
    },
  });

  app.delete("/v1/license", {
    preHandler: [requireAdmin],
    schema: {
      tags: ["License"],
      summary: "Deactivate current license, release slot on authority, and revert to Community",
    },
    handler: async (request) => {
      const hostHint =
        (typeof request.headers.origin === "string"
          ? request.headers.origin
          : null) || request.hostname;
      const { state, verification } = await deactivateLicenseKey(hostHint);
      return {
        license: state,
        verification,
        features: buildFeatureStatusList(state),
      };
    },
  });
}
