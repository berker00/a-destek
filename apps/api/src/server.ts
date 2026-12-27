import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import Fastify from "fastify";
import cors from "@fastify/cors";
import jwt from "@fastify/jwt";
import multipart from "@fastify/multipart";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import { ensureDatabaseSchema } from "./db/index.js";
import { refreshBannedIpsCache } from "./lib/client-security.js";
import { startInactivitySweeper } from "./lib/inactivity-sweeper.js";
import {
  getActiveLicenseState,
  refreshLicenseState,
  startLicenseHeartbeat,
} from "./lib/license-service.js";
import { refreshFileSharingConfig } from "./lib/uploads.js";
import { refreshWelcomeMessageConfig } from "./lib/welcome-bot.js";
import { agentRoutes } from "./routes/agents.js";
import { attachmentRoutes } from "./routes/attachments.js";
import { authRoutes } from "./routes/auth.js";
import { cannedResponseRoutes } from "./routes/canned-responses.js";
import { dashboardRoutes } from "./routes/dashboard.js";
import { internalRoutes } from "./routes/internal.js";
import { licenseRoutes } from "./routes/license.js";
import { liveRoutes } from "./routes/live.js";
import { projectRoutes } from "./routes/projects.js";
import { publicRoutes } from "./routes/public.js";
import { securityRoutes } from "./routes/security.js";
import { ticketRoutes } from "./routes/tickets.js";
import { webhookRoutes } from "./routes/webhooks.js";

function resolveJwtSecret(): string {
  const configured = process.env.JWT_SECRET?.trim();
  const isProd = process.env.NODE_ENV === "production";
  const isWeakOrPlaceholder =
    !configured ||
    configured.length < 32 ||
    configured.includes("please-change") ||
    configured.includes("change-this");

  if (isProd && isWeakOrPlaceholder) {
    throw new Error(
      "FATAL SECURITY ERROR: JWT_SECRET must be set to a strong random string (>= 32 chars) in production."
    );
  }

  if (configured && configured.length >= 16) {
    return configured;
  }

  // Never use a publicly known hardcoded fallback string.
  const ephemeral = crypto.randomBytes(48).toString("hex");
  console.warn(
    "[A-Destek] JWT_SECRET not configured; generated ephemeral dev secret for this process."
  );
  return ephemeral;
}

export async function buildServer() {
  const app = Fastify({
    trustProxy: process.env.TRUST_PROXY === "true",
    logger: {
      level: process.env.LOG_LEVEL ?? "info",
    },
  });

  app.addHook("onSend", async (_request, reply, payload) => {
    if (!reply.hasHeader("X-Content-Type-Options")) {
      reply.header("X-Content-Type-Options", "nosniff");
    }
    if (!reply.hasHeader("Referrer-Policy")) {
      reply.header("Referrer-Policy", "strict-origin-when-cross-origin");
    }
    return payload;
  });

  await app.register(cors, {
    origin: true,
    credentials: true,
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "X-ADestek-Key",
    ],
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
  });

  await app.register(jwt, {
    secret: resolveJwtSecret(),
    sign: {
      expiresIn: "7d",
    },
  });

  await app.register(multipart, {
    limits: {
      files: 1,
      fileSize: 26 * 1024 * 1024,
    },
  });

  await app.register(swagger, {
    openapi: {
      info: {
        title: "A-Destek Core API",
        description:
          "Language-agnostic, platform-independent open-core ticket and support API.",
        version: "0.1.0",
      },
      components: {
        securitySchemes: {
          bearerAuth: {
            type: "http",
            scheme: "bearer",
            bearerFormat: "JWT",
          },
          projectApiKey: {
            type: "apiKey",
            in: "header",
            name: "X-ADestek-Key",
          },
        },
      },
    },
  });

  await app.register(swaggerUi, {
    routePrefix: "/docs",
  });

  app.get("/health", async () => ({
    status: "ok",
    service: "a-destek-api",
    version: "0.1.0",
    licenseTier: getActiveLicenseState().tier,
  }));

  // Serve official A-Destek brand assets and favicon
  const brandFiles: Record<
    string,
    { candidates: string[]; contentType: string }
  > = {
    "/favicon.ico": {
      candidates: [
        path.resolve(process.cwd(), "../../apps/web/public/favicon.ico"),
        path.resolve(process.cwd(), "apps/web/public/favicon.ico"),
      ],
      contentType: "image/x-icon",
    },
    "/brand/icon.png": {
      candidates: [
        path.resolve(process.cwd(), "../../apps/web/public/brand/icon.png"),
        path.resolve(process.cwd(), "apps/web/public/brand/icon.png"),
        path.resolve(process.cwd(), "../../logo/atlasharf Background Removed.png"),
      ],
      contentType: "image/png",
    },
    "/brand/adestek.png": {
      candidates: [
        path.resolve(process.cwd(), "../../apps/web/public/brand/adestek.png"),
        path.resolve(process.cwd(), "apps/web/public/brand/adestek.png"),
        path.resolve(process.cwd(), "../../logo/adestek.png"),
      ],
      contentType: "image/png",
    },
    "/brand/adestek-slogan.png": {
      candidates: [
        path.resolve(
          process.cwd(),
          "../../apps/web/public/brand/adestek-slogan.png"
        ),
        path.resolve(process.cwd(), "apps/web/public/brand/adestek-slogan.png"),
        path.resolve(process.cwd(), "../../logo/adestekwithslogan.png"),
      ],
      contentType: "image/png",
    },
    "/brand/atlas-software.png": {
      candidates: [
        path.resolve(
          process.cwd(),
          "../../apps/web/public/brand/atlas-software.png"
        ),
        path.resolve(process.cwd(), "apps/web/public/brand/atlas-software.png"),
        path.resolve(process.cwd(), "../../logo/atlas-software.png"),
      ],
      contentType: "image/png",
    },
  };

  for (const [routePath, asset] of Object.entries(brandFiles)) {
    app.get(routePath, async (_request, reply) => {
      const found = asset.candidates.find((p) => fs.existsSync(p));
      if (!found) {
        return reply.status(404).send({ error: "ASSET_NOT_FOUND" });
      }
      const buf = fs.readFileSync(found);
      return reply
        .header("Content-Type", asset.contentType)
        .header("Cache-Control", "public, max-age=86400")
        .send(buf);
    });
  }

  // Serve compiled universal embeddable widget bundle
  app.get("/widget/a-destek.js", async (_request, reply) => {
    const candidatePaths = [
      path.resolve(process.cwd(), "../../packages/widget/dist/a-destek.js"),
      path.resolve(process.cwd(), "packages/widget/dist/a-destek.js"),
      path.resolve(process.cwd(), "public/a-destek.js"),
    ];

    const widgetFile = candidatePaths.find((p) => fs.existsSync(p));
    if (!widgetFile) {
      return reply.status(404).send({
        error: "WIDGET_NOT_BUILT",
        message: "Widget bundle not found. Run 'pnpm --filter @a-destek/widget build'.",
      });
    }

    const content = fs.readFileSync(widgetFile, "utf8");
    return reply
      .header("Content-Type", "application/javascript; charset=utf-8")
      .header("Cache-Control", "no-cache")
      .send(content);
  });

  await app.register(authRoutes);
  await app.register(dashboardRoutes);
  await app.register(licenseRoutes);
  await app.register(projectRoutes);
  await app.register(agentRoutes);
  await app.register(ticketRoutes);
  await app.register(cannedResponseRoutes);
  await app.register(webhookRoutes);
  await app.register(attachmentRoutes);
  await app.register(internalRoutes);
  await app.register(securityRoutes);
  await app.register(liveRoutes);
  await app.register(publicRoutes);

  return app;
}

export async function bootstrapRuntime(): Promise<void> {
  await ensureDatabaseSchema();
  await refreshLicenseState();
  startLicenseHeartbeat();
  await refreshFileSharingConfig();
  await refreshWelcomeMessageConfig();
  await refreshBannedIpsCache();
  startInactivitySweeper();
}
