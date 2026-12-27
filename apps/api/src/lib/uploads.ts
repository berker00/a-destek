import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { eq } from "drizzle-orm";
import {
  DEFAULT_ALLOWED_EXTENSIONS,
  SAFE_FILE_EXTENSIONS,
  fileSharingConfigSchema,
  type FileSharingConfig,
  type SafeFileExtension,
} from "@a-destek/shared";
import { db } from "../db/index.js";
import { systemSettings } from "../db/schema.js";

const FILE_SHARING_SETTING_KEY = "file_sharing_config";

const DANGEROUS_SEGMENTS = new Set([
  "php",
  "phtml",
  "phar",
  "php3",
  "php4",
  "php5",
  "exe",
  "dll",
  "bat",
  "cmd",
  "com",
  "msi",
  "scr",
  "pif",
  "sh",
  "bash",
  "zsh",
  "ps1",
  "vbs",
  "vbe",
  "js",
  "mjs",
  "cjs",
  "jsx",
  "ts",
  "html",
  "htm",
  "xhtml",
  "shtml",
  "svg",
  "svgz",
  "xml",
  "jsp",
  "jspx",
  "asp",
  "aspx",
  "cgi",
  "pl",
  "py",
  "rb",
  "jar",
  "war",
  "htaccess",
  "htpasswd",
  "env",
]);

const CANONICAL_MIME_BY_EXT: Record<SafeFileExtension, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  pdf: "application/pdf",
  txt: "text/plain; charset=utf-8",
  csv: "text/csv; charset=utf-8",
  json: "application/json; charset=utf-8",
  md: "text/markdown; charset=utf-8",
  zip: "application/zip",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

const INLINE_SAFE_IMAGE_EXTS = new Set<string>(["png", "jpg", "jpeg", "webp", "gif"]);

export class UploadSecurityError extends Error {
  public readonly code: string;
  public readonly statusCode: number;

  constructor(code: string, message: string, statusCode = 400) {
    super(message);
    this.code = code;
    this.statusCode = statusCode;
  }
}

export function getDefaultFileSharingConfig(): FileSharingConfig {
  return {
    enabled: true,
    allowCustomerUploads: true,
    allowAgentUploads: true,
    maxFileSizeMb: 5,
    allowedExtensions: [...DEFAULT_ALLOWED_EXTENSIONS],
  };
}

let cachedFileConfig: FileSharingConfig = getDefaultFileSharingConfig();

export async function refreshFileSharingConfig(): Promise<FileSharingConfig> {
  const rows = await db
    .select()
    .from(systemSettings)
    .where(eq(systemSettings.key, FILE_SHARING_SETTING_KEY))
    .limit(1);

  const raw = rows[0]?.value;
  if (!raw) {
    cachedFileConfig = getDefaultFileSharingConfig();
    return cachedFileConfig;
  }

  try {
    const parsed = fileSharingConfigSchema.safeParse(JSON.parse(raw));
    cachedFileConfig = parsed.success
      ? parsed.data
      : getDefaultFileSharingConfig();
  } catch {
    cachedFileConfig = getDefaultFileSharingConfig();
  }
  return cachedFileConfig;
}

export function getActiveFileSharingConfig(): FileSharingConfig {
  return cachedFileConfig;
}

export async function saveFileSharingConfig(
  nextConfig: FileSharingConfig
): Promise<FileSharingConfig> {
  const validated = fileSharingConfigSchema.parse(nextConfig);
  await db
    .insert(systemSettings)
    .values({
      key: FILE_SHARING_SETTING_KEY,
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
  cachedFileConfig = validated;
  return cachedFileConfig;
}

export function getUploadDirectory(): string {
  const dir = process.env.UPLOAD_DIR
    ? path.resolve(process.env.UPLOAD_DIR)
    : path.resolve(process.cwd(), "../../uploads");
  fs.mkdirSync(dir, { recursive: true, mode: 0o750 });
  return dir;
}

/**
 * Strips path traversal, control chars, Unicode BiDi spoofing characters,
 * and rejects dangerous double extensions (e.g. "invoice.php.png").
 */
export function sanitizeAndValidateFileName(rawName: string): {
  safeDisplayName: string;
  extension: SafeFileExtension;
} {
  if (!rawName || typeof rawName !== "string") {
    throw new UploadSecurityError("INVALID_FILENAME", "Missing file name.");
  }

  // Reject Unicode BiDi override characters often used to spoof extensions
  if (/[\u202A-\u202E\u2066-\u2069\u200E\u200F]/.test(rawName)) {
    throw new UploadSecurityError(
      "UNSAFE_FILENAME",
      "Filename contains prohibited directional control characters."
    );
  }

  // Strip NUL bytes and ASCII control characters
  const stripped = rawName
    .replace(/[\x00-\x1f\x7f]/g, "")
    .replace(/\\/g, "/")
    .trim();

  const base = path.posix.basename(stripped);
  if (!base || base === "." || base === ".." || base.startsWith(".")) {
    throw new UploadSecurityError(
      "UNSAFE_FILENAME",
      "Hidden or path-traversal filenames are not allowed."
    );
  }

  const segments = base.split(".").filter(Boolean);
  if (segments.length < 2) {
    throw new UploadSecurityError(
      "MISSING_EXTENSION",
      "File must have a valid extension."
    );
  }

  const rawExt = segments[segments.length - 1].toLowerCase();

  // Check every segment for dangerous executable/script double extensions
  for (let i = 1; i < segments.length; i++) {
    const seg = segments[i].toLowerCase();
    if (DANGEROUS_SEGMENTS.has(seg)) {
      throw new UploadSecurityError(
        "DANGEROUS_EXTENSION",
        `Prohibited file extension detected (.${seg}).`
      );
    }
  }

  if (
    !(SAFE_FILE_EXTENSIONS as readonly string[]).includes(rawExt)
  ) {
    throw new UploadSecurityError(
      "DISALLOWED_EXTENSION",
      `Extension .${rawExt} is not permitted by system security policy.`
    );
  }

  const extension = rawExt as SafeFileExtension;
  const rawStem = segments.slice(0, -1).join("_");
  const cleanStem = rawStem
    .normalize("NFKD")
    .replace(/[^\x20-\x7e]/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 80);

  const safeDisplayName = `${cleanStem || "attachment"}.${extension}`;
  return { safeDisplayName, extension };
}

function isSafeUtf8Text(buffer: Buffer): boolean {
  // Reject NUL bytes (binary executable masquerading as text)
  if (buffer.includes(0x00)) return false;
  try {
    const decoder = new TextDecoder("utf-8", { fatal: true });
    decoder.decode(buffer);
    return true;
  } catch {
    return false;
  }
}

/**
 * Verifies real magic bytes / content structure so spoofed extensions are rejected.
 */
export function verifyFileMagicBytes(
  buffer: Buffer,
  extension: SafeFileExtension
): string {
  if (buffer.length === 0) {
    throw new UploadSecurityError("EMPTY_FILE", "Uploaded file is empty.");
  }

  switch (extension) {
    case "png": {
      const ok =
        buffer.length >= 8 &&
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a;
      if (!ok) {
        throw new UploadSecurityError(
          "INVALID_FILE_SIGNATURE",
          "File content does not match a valid PNG image."
        );
      }
      return CANONICAL_MIME_BY_EXT.png;
    }

    case "jpg":
    case "jpeg": {
      const ok =
        buffer.length >= 3 &&
        buffer[0] === 0xff &&
        buffer[1] === 0xd8 &&
        buffer[2] === 0xff;
      if (!ok) {
        throw new UploadSecurityError(
          "INVALID_FILE_SIGNATURE",
          "File content does not match a valid JPEG image."
        );
      }
      return CANONICAL_MIME_BY_EXT[extension];
    }

    case "gif": {
      const header = buffer.subarray(0, 6).toString("ascii");
      if (header !== "GIF87a" && header !== "GIF89a") {
        throw new UploadSecurityError(
          "INVALID_FILE_SIGNATURE",
          "File content does not match a valid GIF image."
        );
      }
      return CANONICAL_MIME_BY_EXT.gif;
    }

    case "webp": {
      const ok =
        buffer.length >= 12 &&
        buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
        buffer.subarray(8, 12).toString("ascii") === "WEBP";
      if (!ok) {
        throw new UploadSecurityError(
          "INVALID_FILE_SIGNATURE",
          "File content does not match a valid WebP image."
        );
      }
      return CANONICAL_MIME_BY_EXT.webp;
    }

    case "pdf": {
      const ok =
        buffer.length >= 5 &&
        buffer.subarray(0, 5).toString("ascii") === "%PDF-";
      if (!ok) {
        throw new UploadSecurityError(
          "INVALID_FILE_SIGNATURE",
          "File content does not match a valid PDF document."
        );
      }
      return CANONICAL_MIME_BY_EXT.pdf;
    }

    case "zip":
    case "docx":
    case "xlsx": {
      const ok =
        buffer.length >= 4 &&
        buffer[0] === 0x50 &&
        buffer[1] === 0x4b &&
        ((buffer[2] === 0x03 && buffer[3] === 0x04) ||
          (buffer[2] === 0x05 && buffer[3] === 0x06));
      if (!ok) {
        throw new UploadSecurityError(
          "INVALID_FILE_SIGNATURE",
          `File content does not match a valid .${extension} archive signature.`
        );
      }
      return CANONICAL_MIME_BY_EXT[extension];
    }

    case "json": {
      if (!isSafeUtf8Text(buffer)) {
        throw new UploadSecurityError(
          "INVALID_FILE_SIGNATURE",
          "JSON file must be valid UTF-8 text."
        );
      }
      try {
        JSON.parse(buffer.toString("utf8"));
      } catch {
        throw new UploadSecurityError(
          "INVALID_FILE_SIGNATURE",
          "File content is not valid JSON."
        );
      }
      return CANONICAL_MIME_BY_EXT.json;
    }

    case "txt":
    case "csv":
    case "md": {
      if (!isSafeUtf8Text(buffer)) {
        throw new UploadSecurityError(
          "INVALID_FILE_SIGNATURE",
          `File content is not valid UTF-8 .${extension} text.`
        );
      }
      return CANONICAL_MIME_BY_EXT[extension];
    }
  }
}

export function validateAndStoreFile(
  buffer: Buffer,
  rawName: string,
  config: FileSharingConfig
): {
  safeDisplayName: string;
  storageName: string;
  extension: SafeFileExtension;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
} {
  const maxBytes = config.maxFileSizeMb * 1024 * 1024;
  if (buffer.length > maxBytes) {
    throw new UploadSecurityError(
      "FILE_TOO_LARGE",
      `File exceeds the maximum allowed size of ${config.maxFileSizeMb} MB.`,
      413
    );
  }

  const { safeDisplayName, extension } = sanitizeAndValidateFileName(rawName);

  if (!config.allowedExtensions.includes(extension)) {
    throw new UploadSecurityError(
      "EXTENSION_DISABLED",
      `File extension .${extension} is currently disabled by administrator policy.`
    );
  }

  const mimeType = verifyFileMagicBytes(buffer, extension);
  const sha256 = crypto.createHash("sha256").update(buffer).digest("hex");
  const uuid = crypto.randomUUID();
  const storageName = `${uuid}.${extension}`;
  const systemFileName = buildSafeDownloadName(storageName, extension);

  const uploadDir = getUploadDirectory();
  const targetPath = path.resolve(uploadDir, storageName);
  if (!targetPath.startsWith(uploadDir + path.sep)) {
    throw new UploadSecurityError("STORAGE_PATH_ERROR", "Invalid storage path.", 500);
  }

  fs.writeFileSync(targetPath, buffer, { mode: 0o640 });

  return {
    safeDisplayName: systemFileName,
    storageName,
    extension,
    mimeType,
    sizeBytes: buffer.length,
    sha256,
  };
}

export function buildSafeDownloadName(
  storageName: string,
  extension: string
): string {
  const shortHex = storageName.replace(/[^a-f0-9]/gi, "").slice(0, 12);
  const cleanExt = extension.replace(/[^a-z0-9]/gi, "").toLowerCase();
  return `adestek-${shortHex || "file"}.${cleanExt}`;
}

export function resolveSafeStoredFilePath(storageName: string): string | null {
  if (!/^[0-9a-f-]{36}\.[a-z0-9]{2,5}$/i.test(storageName)) {
    return null;
  }
  const uploadDir = getUploadDirectory();
  const fullPath = path.resolve(uploadDir, storageName);
  if (!fullPath.startsWith(uploadDir + path.sep)) {
    return null;
  }
  if (!fs.existsSync(fullPath)) {
    return null;
  }
  return fullPath;
}

export function isInlinePreviewableImage(extension: string): boolean {
  return INLINE_SAFE_IMAGE_EXTS.has(extension.toLowerCase());
}
