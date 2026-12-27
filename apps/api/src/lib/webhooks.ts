import crypto from "node:crypto";
import { and, eq } from "drizzle-orm";
import type { WebhookEvent } from "@a-destek/shared";
import { db } from "../db/index.js";
import { webhooks } from "../db/schema.js";
import { validateWebhookTargetUrl } from "./security-guards.js";

export async function dispatchWebhooks(
  projectId: string,
  event: WebhookEvent,
  data: Record<string, unknown>
): Promise<void> {
  const hooks = await db
    .select()
    .from(webhooks)
    .where(and(eq(webhooks.projectId, projectId), eq(webhooks.active, true)));

  const matching = hooks.filter((h) => h.events.includes(event));
  if (matching.length === 0) return;

  const payload = JSON.stringify({
    event,
    timestamp: new Date().toISOString(),
    data,
  });

  await Promise.allSettled(
    matching.map(async (hook) => {
      const signature = crypto
        .createHmac("sha256", hook.secret)
        .update(payload)
        .digest("hex");

      try {
        // Re-validate right before dispatch to defend against DNS rebinding SSRF
        const ssrfCheck = await validateWebhookTargetUrl(hook.url);
        if (!ssrfCheck.ok) {
          await db
            .update(webhooks)
            .set({
              lastStatusCode: 0,
              lastTriggeredAt: new Date(),
            })
            .where(eq(webhooks.id, hook.id));
          return;
        }

        const res = await fetch(hook.url, {
          method: "POST",
          redirect: "error",
          headers: {
            "Content-Type": "application/json",
            "User-Agent": "A-Destek-Webhook/0.1",
            "X-ADestek-Event": event,
            "X-ADestek-Signature": `sha256=${signature}`,
          },
          body: payload,
          signal: AbortSignal.timeout(8000),
        });

        await db
          .update(webhooks)
          .set({
            lastStatusCode: res.status,
            lastTriggeredAt: new Date(),
          })
          .where(eq(webhooks.id, hook.id));
      } catch {
        await db
          .update(webhooks)
          .set({
            lastStatusCode: 0,
            lastTriggeredAt: new Date(),
          })
          .where(eq(webhooks.id, hook.id));
      }
    })
  );
}
