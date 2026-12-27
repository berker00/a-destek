import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { welcomeMessageConfigSchema } from "@a-destek/shared";
import {
  banIpAddress,
  listBannedIps,
  unbanIpAddress,
} from "../lib/client-security.js";
import {
  getWelcomeMessageConfig,
  saveWelcomeMessageConfig,
} from "../lib/welcome-bot.js";
import { requireSupportAgent } from "../middleware/auth.js";

const banIpSchema = z.object({
  ipAddress: z.string().min(3).max(64),
  reason: z.string().max(300).optional().nullable(),
});

export async function securityRoutes(app: FastifyInstance): Promise<void> {
  app.get("/v1/security/banned-ips", {
    preHandler: [requireSupportAgent],
    schema: {
      tags: ["Security"],
      summary: "List all banned customer IP addresses",
    },
    handler: async () => {
      const items = await listBannedIps();
      return { bannedIps: items };
    },
  });

  app.post("/v1/security/banned-ips", {
    preHandler: [requireSupportAgent],
    schema: {
      tags: ["Security"],
      summary: "Ban a customer IP address from accessing support widgets",
    },
    handler: async (request, reply) => {
      const parsed = banIpSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: "VALIDATION_ERROR",
          details: parsed.error.flatten(),
        });
      }
      const record = await banIpAddress(
        parsed.data.ipAddress,
        parsed.data.reason ?? null,
        request.user.sub
      );
      return reply.status(201).send({ bannedIp: record });
    },
  });

  app.delete<{ Params: { ip: string } }>("/v1/security/banned-ips/:ip", {
    preHandler: [requireSupportAgent],
    schema: {
      tags: ["Security"],
      summary: "Remove an IP address ban",
    },
    handler: async (request, reply) => {
      const ip = decodeURIComponent(request.params.ip);
      const removed = await unbanIpAddress(ip);
      if (!removed) {
        return reply.status(404).send({ error: "NOT_FOUND" });
      }
      return { unbanned: true };
    },
  });

  app.get("/v1/settings/welcome-message", {
    preHandler: [requireSupportAgent],
    schema: {
      tags: ["Settings"],
      summary: "Get automated A-Destek Bot welcome message configuration",
    },
    handler: async () => {
      return { config: getWelcomeMessageConfig() };
    },
  });

  app.put("/v1/settings/welcome-message", {
    preHandler: [requireSupportAgent],
    schema: {
      tags: ["Settings"],
      summary: "Update automated A-Destek Bot welcome message configuration",
    },
    handler: async (request, reply) => {
      const parsed = welcomeMessageConfigSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: "VALIDATION_ERROR",
          details: parsed.error.flatten(),
        });
      }
      const config = await saveWelcomeMessageConfig(parsed.data);
      return { config };
    },
  });
}
