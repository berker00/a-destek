import zlib from "node:zlib";
import { asc, eq } from "drizzle-orm";
import { db } from "../db/index.js";
import {
  attachments,
  internalMessages,
  internalRequestArchives,
  messages,
  ticketArchives,
} from "../db/schema.js";
import {
  compressTicketMessages,
  decompressTicketMessages,
  type ArchivedAttachmentRef,
  type ArchivedMessageRecord,
} from "./ticket-archive.js";
import { buildSafeDownloadName } from "./uploads.js";

export interface ArchiveMetaDto {
  compression: string;
  originalBytes: number;
  compressedBytes: number;
  messageCount: number;
  savedPercent: number;
  archivedAt: string;
}

export async function archiveTicketConversation(
  ticketId: string
): Promise<ArchiveMetaDto | null> {
  const [existingArchive] = await db
    .select()
    .from(ticketArchives)
    .where(eq(ticketArchives.ticketId, ticketId))
    .limit(1);

  const hotMessages = await db
    .select()
    .from(messages)
    .where(eq(messages.ticketId, ticketId))
    .orderBy(asc(messages.createdAt));

  // Already archived and no new hot messages
  if (existingArchive && hotMessages.length === 0) {
    const saved =
      existingArchive.originalBytes > 0
        ? Math.max(
            0,
            Math.round(
              (1 -
                existingArchive.compressedBytes /
                  existingArchive.originalBytes) *
                100
            )
          )
        : 0;
    return {
      compression: existingArchive.compression,
      originalBytes: existingArchive.originalBytes,
      compressedBytes: existingArchive.compressedBytes,
      messageCount: existingArchive.messageCount,
      savedPercent: saved,
      archivedAt: existingArchive.archivedAt.toISOString(),
    };
  }

  const prevMessages = existingArchive
    ? decompressTicketMessages(existingArchive.compressedData)
    : [];

  const ticketAtts = await db
    .select()
    .from(attachments)
    .where(eq(attachments.ticketId, ticketId));

  const msgInternalMap = new Map<string, boolean>();
  for (const m of hotMessages) {
    msgInternalMap.set(m.id, m.isInternalNote);
  }

  // Persist archivedMessageId and isInternalNote on attachments before purging hot messages
  for (const att of ticketAtts) {
    if (att.messageId) {
      await db
        .update(attachments)
        .set({
          archivedMessageId: att.messageId,
          isInternalNote: msgInternalMap.get(att.messageId) ?? att.isInternalNote,
        })
        .where(eq(attachments.id, att.id));
    }
  }

  const attByMsg = new Map<string, ArchivedAttachmentRef[]>();
  for (const att of ticketAtts) {
    const key = att.messageId ?? att.archivedMessageId;
    if (!key) continue;
    const list = attByMsg.get(key) ?? [];
    list.push({
      id: att.id,
      originalName: buildSafeDownloadName(att.storageName, att.extension),
      extension: att.extension,
      mimeType: att.mimeType,
      sizeBytes: att.sizeBytes,
    });
    attByMsg.set(key, list);
  }

  const hotRecords: ArchivedMessageRecord[] = hotMessages.map((m) => ({
    id: m.id,
    ticketId: m.ticketId,
    senderType: m.senderType,
    senderUserId: m.senderUserId,
    senderName: m.senderName,
    body: m.body,
    isInternalNote: m.isInternalNote,
    createdAt: m.createdAt.toISOString(),
    attachments: attByMsg.get(m.id) ?? [],
  }));

  const combined = [...prevMessages, ...hotRecords];
  const bundle = compressTicketMessages(combined);

  await db
    .insert(ticketArchives)
    .values({
      ticketId,
      compression: "gzip",
      compressedData: bundle.compressed,
      originalBytes: bundle.originalBytes,
      compressedBytes: bundle.compressedBytes,
      messageCount: bundle.messageCount,
      archivedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: ticketArchives.ticketId,
      set: {
        compression: "gzip",
        compressedData: bundle.compressed,
        originalBytes: bundle.originalBytes,
        compressedBytes: bundle.compressedBytes,
        messageCount: bundle.messageCount,
        archivedAt: new Date(),
      },
    });

  // Purge hot messages to keep active table lean (attachments FK is ON DELETE SET NULL)
  if (hotMessages.length > 0) {
    await db.delete(messages).where(eq(messages.ticketId, ticketId));
  }

  const savedPercent =
    bundle.originalBytes > 0
      ? Math.max(
          0,
          Math.round((1 - bundle.compressedBytes / bundle.originalBytes) * 100)
        )
      : 0;

  return {
    compression: "gzip",
    originalBytes: bundle.originalBytes,
    compressedBytes: bundle.compressedBytes,
    messageCount: bundle.messageCount,
    savedPercent,
    archivedAt: new Date().toISOString(),
  };
}

export async function restoreTicketConversation(ticketId: string): Promise<void> {
  const [archive] = await db
    .select()
    .from(ticketArchives)
    .where(eq(ticketArchives.ticketId, ticketId))
    .limit(1);

  if (!archive) return;

  const archivedMessages = decompressTicketMessages(archive.compressedData);
  for (const m of archivedMessages) {
    await db
      .insert(messages)
      .values({
        id: m.id,
        ticketId: m.ticketId,
        senderType: m.senderType,
        senderUserId: m.senderUserId,
        senderName: m.senderName,
        body: m.body,
        isInternalNote: m.isInternalNote,
        createdAt: new Date(m.createdAt),
      })
      .onConflictDoNothing();
  }

  // Re-link attachments back to restored message rows
  const ticketAtts = await db
    .select()
    .from(attachments)
    .where(eq(attachments.ticketId, ticketId));

  for (const att of ticketAtts) {
    if (!att.messageId && att.archivedMessageId) {
      await db
        .update(attachments)
        .set({ messageId: att.archivedMessageId })
        .where(eq(attachments.id, att.id));
    }
  }

  await db
    .delete(ticketArchives)
    .where(eq(ticketArchives.ticketId, ticketId));
}

export async function loadTicketConversation(
  ticketId: string,
  includeInternal: boolean
): Promise<{
  messages: ArchivedMessageRecord[];
  archive: ArchiveMetaDto | null;
}> {
  const [archive] = await db
    .select()
    .from(ticketArchives)
    .where(eq(ticketArchives.ticketId, ticketId))
    .limit(1);

  if (archive) {
    const all = decompressTicketMessages(archive.compressedData);
    const filtered = includeInternal
      ? all
      : all.filter((m) => !m.isInternalNote);
    const savedPercent =
      archive.originalBytes > 0
        ? Math.max(
            0,
            Math.round(
              (1 - archive.compressedBytes / archive.originalBytes) * 100
            )
          )
        : 0;
    return {
      messages: filtered,
      archive: {
        compression: archive.compression,
        originalBytes: archive.originalBytes,
        compressedBytes: archive.compressedBytes,
        messageCount: archive.messageCount,
        savedPercent,
        archivedAt: archive.archivedAt.toISOString(),
      },
    };
  }

  const hotMsgs = await db
    .select()
    .from(messages)
    .where(eq(messages.ticketId, ticketId))
    .orderBy(asc(messages.createdAt));

  const visibleMsgs = includeInternal
    ? hotMsgs
    : hotMsgs.filter((m) => !m.isInternalNote);

  const ticketAtts = await db
    .select()
    .from(attachments)
    .where(eq(attachments.ticketId, ticketId));

  const byMsg = new Map<string, ArchivedAttachmentRef[]>();
  for (const att of ticketAtts) {
    const key = att.messageId ?? att.archivedMessageId;
    if (!key) continue;
    const list = byMsg.get(key) ?? [];
    list.push({
      id: att.id,
      originalName: buildSafeDownloadName(att.storageName, att.extension),
      extension: att.extension,
      mimeType: att.mimeType,
      sizeBytes: att.sizeBytes,
    });
    byMsg.set(key, list);
  }

  return {
    messages: visibleMsgs.map((m) => ({
      id: m.id,
      ticketId: m.ticketId,
      senderType: m.senderType,
      senderUserId: m.senderUserId,
      senderName: m.senderName,
      body: m.body,
      isInternalNote: m.isInternalNote,
      createdAt: m.createdAt.toISOString(),
      attachments: byMsg.get(m.id) ?? [],
    })),
    archive: null,
  };
}

export async function getArchiveStorageStats() {
  const rows = await db
    .select({
      originalBytes: ticketArchives.originalBytes,
      compressedBytes: ticketArchives.compressedBytes,
    })
    .from(ticketArchives);

  let totalOriginalBytes = 0;
  let totalCompressedBytes = 0;
  for (const r of rows) {
    totalOriginalBytes += r.originalBytes;
    totalCompressedBytes += r.compressedBytes;
  }

  const savedPercent =
    totalOriginalBytes > 0
      ? Math.max(
          0,
          Math.round((1 - totalCompressedBytes / totalOriginalBytes) * 100)
        )
      : 0;

  return {
    archivedCount: rows.length,
    totalOriginalBytes,
    totalCompressedBytes,
    savedPercent,
  };
}

export interface ArchivedInternalMessageRecord {
  id: string;
  requestId: string;
  senderUserId: string | null;
  senderName: string;
  senderRole: string;
  body: string;
  createdAt: string;
  attachments: ArchivedAttachmentRef[];
}

function compressInternalMessages(msgs: ArchivedInternalMessageRecord[]) {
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

function decompressInternalMessages(
  compressed: Buffer
): ArchivedInternalMessageRecord[] {
  const rawBuf = zlib.gunzipSync(compressed, {
    maxOutputLength: 16 * 1024 * 1024,
  });
  const parsed = JSON.parse(rawBuf.toString("utf8")) as {
    messages?: ArchivedInternalMessageRecord[];
  };
  return Array.isArray(parsed.messages) ? parsed.messages : [];
}

export async function archiveInternalConversation(
  requestId: string
): Promise<void> {
  const [existingArchive] = await db
    .select()
    .from(internalRequestArchives)
    .where(eq(internalRequestArchives.requestId, requestId))
    .limit(1);

  const hotMessages = await db
    .select()
    .from(internalMessages)
    .where(eq(internalMessages.requestId, requestId))
    .orderBy(asc(internalMessages.createdAt));

  if (existingArchive && hotMessages.length === 0) return;

  const prevMessages = existingArchive
    ? decompressInternalMessages(existingArchive.compressedData)
    : [];

  const reqAtts = await db
    .select()
    .from(attachments)
    .where(eq(attachments.internalRequestId, requestId));

  const attByMsg = new Map<string, ArchivedAttachmentRef[]>();
  for (const att of reqAtts) {
    if (!att.internalMessageId) continue;
    const list = attByMsg.get(att.internalMessageId) ?? [];
    list.push({
      id: att.id,
      originalName: buildSafeDownloadName(att.storageName, att.extension),
      extension: att.extension,
      mimeType: att.mimeType,
      sizeBytes: att.sizeBytes,
    });
    attByMsg.set(att.internalMessageId, list);
  }

  const hotRecords: ArchivedInternalMessageRecord[] = hotMessages.map((m) => ({
    id: m.id,
    requestId: m.requestId,
    senderUserId: m.senderUserId,
    senderName: m.senderName,
    senderRole: m.senderRole,
    body: m.body,
    createdAt: m.createdAt.toISOString(),
    attachments: attByMsg.get(m.id) ?? [],
  }));

  const combined = [...prevMessages, ...hotRecords];
  const bundle = compressInternalMessages(combined);

  await db
    .insert(internalRequestArchives)
    .values({
      requestId,
      compression: "gzip",
      compressedData: bundle.compressed,
      originalBytes: bundle.originalBytes,
      compressedBytes: bundle.compressedBytes,
      messageCount: bundle.messageCount,
      archivedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: internalRequestArchives.requestId,
      set: {
        compression: "gzip",
        compressedData: bundle.compressed,
        originalBytes: bundle.originalBytes,
        compressedBytes: bundle.compressedBytes,
        messageCount: bundle.messageCount,
        archivedAt: new Date(),
      },
    });

  if (hotMessages.length > 0) {
    await db
      .delete(internalMessages)
      .where(eq(internalMessages.requestId, requestId));
  }
}

export async function restoreInternalConversation(
  requestId: string
): Promise<void> {
  const [archive] = await db
    .select()
    .from(internalRequestArchives)
    .where(eq(internalRequestArchives.requestId, requestId))
    .limit(1);

  if (!archive) return;

  const archivedMessages = decompressInternalMessages(archive.compressedData);
  for (const m of archivedMessages) {
    await db
      .insert(internalMessages)
      .values({
        id: m.id,
        requestId: m.requestId,
        senderUserId: m.senderUserId,
        senderName: m.senderName,
        senderRole: m.senderRole,
        body: m.body,
        createdAt: new Date(m.createdAt),
      })
      .onConflictDoNothing();
  }

  await db
    .delete(internalRequestArchives)
    .where(eq(internalRequestArchives.requestId, requestId));
}

export async function loadInternalConversation(requestId: string): Promise<{
  messages: ArchivedInternalMessageRecord[];
  isArchived: boolean;
}> {
  const [archive] = await db
    .select()
    .from(internalRequestArchives)
    .where(eq(internalRequestArchives.requestId, requestId))
    .limit(1);

  if (archive) {
    return {
      messages: decompressInternalMessages(archive.compressedData),
      isArchived: true,
    };
  }

  const [thread, internalAtts] = await Promise.all([
    db
      .select()
      .from(internalMessages)
      .where(eq(internalMessages.requestId, requestId))
      .orderBy(asc(internalMessages.createdAt)),
    db
      .select({
        id: attachments.id,
        internalMessageId: attachments.internalMessageId,
        storageName: attachments.storageName,
        extension: attachments.extension,
        mimeType: attachments.mimeType,
        sizeBytes: attachments.sizeBytes,
      })
      .from(attachments)
      .where(eq(attachments.internalRequestId, requestId)),
  ]);

  const attByMsg = new Map<string, ArchivedAttachmentRef[]>();
  for (const a of internalAtts) {
    if (!a.internalMessageId) continue;
    const list = attByMsg.get(a.internalMessageId) ?? [];
    list.push({
      id: a.id,
      originalName: buildSafeDownloadName(a.storageName, a.extension),
      extension: a.extension,
      mimeType: a.mimeType,
      sizeBytes: a.sizeBytes,
    });
    attByMsg.set(a.internalMessageId, list);
  }

  return {
    messages: thread.map((m) => ({
      id: m.id,
      requestId: m.requestId,
      senderUserId: m.senderUserId,
      senderName: m.senderName,
      senderRole: m.senderRole,
      body: m.body,
      createdAt: m.createdAt.toISOString(),
      attachments: attByMsg.get(m.id) ?? [],
    })),
    isArchived: false,
  };
}
