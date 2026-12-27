import crypto from "node:crypto";

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function generateApiKey(prefix: "adk_live" | "adk_hmac" | "adk_wh"): string {
  return `${prefix}_${crypto.randomBytes(24).toString("hex")}`;
}

const TICKET_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateTicketPublicCode(): string {
  const bytes = crypto.randomBytes(8);
  let chars = "";
  for (let i = 0; i < 8; i += 1) {
    chars += TICKET_CODE_ALPHABET[bytes[i] % TICKET_CODE_ALPHABET.length];
  }
  return `TK-${chars.slice(0, 4)}-${chars.slice(4, 8)}`;
}

export function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  const suffix = crypto.randomBytes(3).toString("hex");
  return `${base || "project"}-${suffix}`;
}

export function verifyCustomerHmac(
  email: string,
  hmacSecret: string,
  providedHash?: string
): boolean {
  if (!providedHash) return false;
  const expected = crypto
    .createHmac("sha256", hmacSecret)
    .update(email.trim().toLowerCase())
    .digest("hex");
  const expectedBuf = Buffer.from(expected, "utf8");
  const providedBuf = Buffer.from(providedHash.trim().toLowerCase(), "utf8");
  if (expectedBuf.length !== providedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}
