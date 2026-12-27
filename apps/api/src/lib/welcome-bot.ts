import { eq } from "drizzle-orm";
import {
  welcomeMessageConfigSchema,
  type Locale,
  type WelcomeMessageConfig,
} from "@a-destek/shared";
import { db } from "../db/index.js";
import { systemSettings } from "../db/schema.js";

const WELCOME_SETTINGS_KEY = "welcome_message_config";

export const DEFAULT_WELCOME_CONFIG: WelcomeMessageConfig = {
  enabled: true,
  botName: "A-Destek Bot",
  messageTr:
    "Merhaba, destek hattımıza hoş geldiniz. Talebiniz alınmıştır; en kısa sürede bir destek temsilcimiz sizinle ilgilenecektir.",
  messageEn:
    "Hello and welcome to support. Your request has been received; a support specialist will assist you shortly.",
};

let cachedWelcomeConfig: WelcomeMessageConfig = { ...DEFAULT_WELCOME_CONFIG };

export async function refreshWelcomeMessageConfig(): Promise<WelcomeMessageConfig> {
  const [row] = await db
    .select()
    .from(systemSettings)
    .where(eq(systemSettings.key, WELCOME_SETTINGS_KEY))
    .limit(1);

  if (!row) {
    cachedWelcomeConfig = { ...DEFAULT_WELCOME_CONFIG };
    return cachedWelcomeConfig;
  }

  try {
    const parsed = welcomeMessageConfigSchema.safeParse(JSON.parse(row.value));
    if (parsed.success) {
      cachedWelcomeConfig = parsed.data;
      return cachedWelcomeConfig;
    }
  } catch {
    // fallback to defaults on invalid stored json
  }

  cachedWelcomeConfig = { ...DEFAULT_WELCOME_CONFIG };
  return cachedWelcomeConfig;
}

export function getWelcomeMessageConfig(): WelcomeMessageConfig {
  return cachedWelcomeConfig;
}

export async function saveWelcomeMessageConfig(
  next: WelcomeMessageConfig
): Promise<WelcomeMessageConfig> {
  const validated = welcomeMessageConfigSchema.parse(next);
  await db
    .insert(systemSettings)
    .values({
      key: WELCOME_SETTINGS_KEY,
      value: JSON.stringify(validated),
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: systemSettings.key,
      set: {
        value: JSON.stringify(validated),
        updatedAt: new Date(),
      },
    });
  cachedWelcomeConfig = validated;
  return cachedWelcomeConfig;
}

export function resolveWelcomeText(locale: Locale): string | null {
  const cfg = cachedWelcomeConfig;
  if (!cfg.enabled) return null;
  const primary = locale === "en" ? cfg.messageEn : cfg.messageTr;
  const fallback = locale === "en" ? cfg.messageTr : cfg.messageEn;
  const text = (primary || fallback).trim();
  return text.length > 0 ? text : null;
}
