import zlib from "node:zlib";

export interface ArchivedAttachmentRef {
  id: string;
  originalName: string;
  extension: string;
  mimeType: string;
  sizeBytes: number;
}

export interface ArchivedMessageRecord {
  id: string;
  ticketId: string;
  senderType: string;
  senderUserId: string | null;
  senderName: string;
  body: string;
  isInternalNote: boolean;
  createdAt: string;
  attachments: ArchivedAttachmentRef[];
}

export interface CompressedArchiveBundle {
  compressed: Buffer;
  originalBytes: number;
  compressedBytes: number;
  messageCount: number;
}

export function compressTicketMessages(
  msgs: ArchivedMessageRecord[]
): CompressedArchiveBundle {
  const json = JSON.stringify({
    version: 1,
    archivedAt: new Date().toISOString(),
    messages: msgs,
  });
  const rawBuf = Buffer.from(json, "utf8");
  const compressed = zlib.gzipSync(rawBuf, { level: 9 });
  return {
    compressed,
    originalBytes: rawBuf.length,
    compressedBytes: compressed.length,
    messageCount: msgs.length,
  };
}

export function decompressTicketMessages(
  compressed: Buffer
): ArchivedMessageRecord[] {
  const rawBuf = zlib.gunzipSync(compressed, {
    maxOutputLength: 16 * 1024 * 1024,
  });
  const parsed = JSON.parse(rawBuf.toString("utf8")) as {
    messages?: ArchivedMessageRecord[];
  };
  return Array.isArray(parsed.messages) ? parsed.messages : [];
}
