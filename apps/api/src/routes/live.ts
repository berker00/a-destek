import type { FastifyInstance } from "fastify";
import { eq } from "drizzle-orm";
import { hasFeature } from "@a-destek/licensing";
import { db } from "../db/index.js";
import { departmentMembers } from "../db/schema.js";
import { getActiveLicenseState } from "../lib/license-service.js";
import { liveTypingHub, type LiveStreamEvent } from "../lib/live-typing.js";
import type { JwtUserPayload } from "../middleware/auth.js";

export async function liveRoutes(app: FastifyInstance): Promise<void> {
  app.get<{ Querystring: { token?: string } }>("/v1/live/stream", {
    schema: {
      tags: ["Live"],
      summary: "Real-time SSE stream for live customer keystroke previews and ticket events",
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

      let user: JwtUserPayload;
      try {
        user = await app.jwt.verify<JwtUserPayload>(token);
      } catch {
        return reply.status(401).send({ error: "UNAUTHORIZED" });
      }

      const isDeptStaff = user.role === "department_staff";
      let allowedDeptIds: Set<string> | null = null;
      if (isDeptStaff) {
        const memberships = await db
          .select({ departmentId: departmentMembers.departmentId })
          .from(departmentMembers)
          .where(eq(departmentMembers.userId, user.sub));
        allowedDeptIds = new Set(memberships.map((m) => m.departmentId));
      }

      reply.hijack();

      const res = reply.raw;
      res.writeHead(200, {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
        "Access-Control-Allow-Origin": request.headers.origin ?? "*",
        "Access-Control-Allow-Credentials": "true",
      });

      const sendEvent = (event: LiveStreamEvent) => {
        // Strictly isolate department_staff from external customer live keystrokes and tickets
        if (isDeptStaff) {
          if (event.type !== "internal_event") return;
          if (allowedDeptIds && !allowedDeptIds.has(event.departmentId)) return;
          res.write(`data: ${JSON.stringify(event)}\n\n`);
          return;
        }

        const allowKeystrokes = hasFeature(
          getActiveLicenseState(),
          "live_typing_preview"
        );
        if (
          !allowKeystrokes &&
          (event.type === "draft_update" || event.type === "draft_remove")
        ) {
          return;
        }
        res.write(`data: ${JSON.stringify(event)}\n\n`);
      };

      const initialAllowed =
        !isDeptStaff &&
        hasFeature(getActiveLicenseState(), "live_typing_preview");
      res.write(
        `data: ${JSON.stringify({
          type: "snapshot",
          drafts: initialAllowed ? liveTypingHub.getActiveDrafts() : [],
        } satisfies LiveStreamEvent)}\n\n`
      );

      const unsubscribe = liveTypingHub.subscribe(sendEvent);
      const keepAlive = setInterval(() => {
        res.write(": ping\n\n");
      }, 20_000);

      request.raw.on("close", () => {
        clearInterval(keepAlive);
        unsubscribe();
        res.end();
      });
    },
  });
}
