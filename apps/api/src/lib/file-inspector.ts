import fs from "node:fs";
import zlib from "node:zlib";

export interface ZipEntryMeta {
  name: string;
  compressedSize: number;
  uncompressedSize: number;
  isDirectory: boolean;
}

export type InspectedFileResult =
  | { kind: "image" }
  | { kind: "pdf" }
  | { kind: "text"; content: string; truncated: boolean }
  | { kind: "json"; content: string; truncated: boolean }
  | {
      kind: "table";
      headers: string[];
      rows: string[][];
      totalRows: number;
      truncated: boolean;
    }
  | {
      kind: "document";
      paragraphs: string[];
      truncated: boolean;
    }
  | {
      kind: "archive";
      entries: ZipEntryMeta[];
      totalEntries: number;
      truncated: boolean;
    };

interface InternalZipEntry extends ZipEntryMeta {
  compressionMethod: number;
  localHeaderOffset: number;
}

const MAX_TEXT_PREVIEW_BYTES = 200 * 1024;
const MAX_XML_INFLATE_BYTES = 2 * 1024 * 1024;
const MAX_TABLE_ROWS = 200;
const MAX_ZIP_ENTRIES = 250;

function decodeXmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    });
}

function readZipCentralDirectory(buf: Buffer): InternalZipEntry[] {
  // Locate End of Central Directory signature (0x06054b50) searching backwards
  const minOffset = Math.max(0, buf.length - 65557);
  let eocdOffset = -1;
  for (let i = buf.length - 22; i >= minOffset; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    return [];
  }

  const totalEntries = buf.readUInt16LE(eocdOffset + 10);
  const cdOffset = buf.readUInt32LE(eocdOffset + 16);
  if (cdOffset >= buf.length) return [];

  const entries: InternalZipEntry[] = [];
  let ptr = cdOffset;

  for (let i = 0; i < totalEntries && ptr + 46 <= buf.length; i++) {
    if (buf.readUInt32LE(ptr) !== 0x02014b50) break;
    const compressionMethod = buf.readUInt16LE(ptr + 10);
    const compressedSize = buf.readUInt32LE(ptr + 20);
    const uncompressedSize = buf.readUInt32LE(ptr + 24);
    const nameLen = buf.readUInt16LE(ptr + 28);
    const extraLen = buf.readUInt16LE(ptr + 30);
    const commentLen = buf.readUInt16LE(ptr + 32);
    const localHeaderOffset = buf.readUInt32LE(ptr + 42);

    const nameEnd = ptr + 46 + nameLen;
    if (nameEnd > buf.length) break;

    const rawName = buf.subarray(ptr + 46, nameEnd).toString("utf8");
    const safeName = rawName.replace(/[\x00-\x1f\x7f]/g, "");

    entries.push({
      name: safeName,
      compressedSize,
      uncompressedSize,
      isDirectory: safeName.endsWith("/"),
      compressionMethod,
      localHeaderOffset,
    });

    ptr = nameEnd + extraLen + commentLen;
  }

  return entries;
}

function extractZipEntrySafe(
  buf: Buffer,
  entry: InternalZipEntry
): Buffer | null {
  if (entry.uncompressedSize > MAX_XML_INFLATE_BYTES) {
    return null;
  }
  const offset = entry.localHeaderOffset;
  if (offset + 30 > buf.length) return null;
  if (buf.readUInt32LE(offset) !== 0x04034b50) return null;

  const nameLen = buf.readUInt16LE(offset + 26);
  const extraLen = buf.readUInt16LE(offset + 28);
  const dataStart = offset + 30 + nameLen + extraLen;
  const dataEnd = dataStart + entry.compressedSize;
  if (dataEnd > buf.length) return null;

  const rawSlice = buf.subarray(dataStart, dataEnd);
  if (entry.compressionMethod === 0) {
    return rawSlice;
  }
  if (entry.compressionMethod === 8) {
    try {
      return zlib.inflateRawSync(rawSlice, {
        maxOutputLength: MAX_XML_INFLATE_BYTES,
      });
    } catch {
      return null;
    }
  }
  return null;
}

function parseCsvText(raw: string): {
  headers: string[];
  rows: string[][];
  totalRows: number;
  truncated: boolean;
} {
  const allRows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (inQuotes) {
      if (ch === '"') {
        if (raw[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === "," || ch === ";") {
      row.push(field.trim());
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && raw[i + 1] === "\n") i++;
      row.push(field.trim());
      field = "";
      if (row.some((c) => c.length > 0)) {
        allRows.push(row);
      }
      row = [];
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some((c) => c.length > 0)) {
      allRows.push(row);
    }
  }

  const headers = allRows[0] ?? [];
  const dataRows = allRows.slice(1);
  return {
    headers,
    rows: dataRows.slice(0, MAX_TABLE_ROWS),
    totalRows: dataRows.length,
    truncated: dataRows.length > MAX_TABLE_ROWS,
  };
}

function inspectDocxBuffer(buf: Buffer): InspectedFileResult {
  const entries = readZipCentralDirectory(buf);
  const docEntry = entries.find((e) => e.name === "word/document.xml");
  if (!docEntry) {
    return { kind: "document", paragraphs: [], truncated: false };
  }
  const xmlBuf = extractZipEntrySafe(buf, docEntry);
  if (!xmlBuf) {
    return { kind: "document", paragraphs: [], truncated: true };
  }

  const xml = xmlBuf.toString("utf8");
  const paragraphMatches = xml.match(/<w:p[\s>][\s\S]*?<\/w:p>/g) ?? [];
  const paragraphs: string[] = [];

  for (const pXml of paragraphMatches) {
    const textParts = Array.from(
      pXml.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g)
    ).map((m) => decodeXmlEntities(m[1] ?? ""));
    const line = textParts.join("").trim();
    if (line.length > 0) {
      paragraphs.push(line);
      if (paragraphs.length >= 400) break;
    }
  }

  return {
    kind: "document",
    paragraphs,
    truncated: paragraphMatches.length > 400,
  };
}

function colRefToIndex(ref: string): number {
  const letters = ref.replace(/[^A-Z]/gi, "").toUpperCase();
  let col = 0;
  for (let i = 0; i < letters.length; i++) {
    col = col * 26 + (letters.charCodeAt(i) - 64);
  }
  return Math.max(0, col - 1);
}

function inspectXlsxBuffer(buf: Buffer): InspectedFileResult {
  const entries = readZipCentralDirectory(buf);
  const sharedStringsEntry = entries.find(
    (e) => e.name === "xl/sharedStrings.xml"
  );
  const sheetEntry =
    entries.find((e) => e.name === "xl/worksheets/sheet1.xml") ??
    entries.find((e) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(e.name));

  if (!sheetEntry) {
    return {
      kind: "table",
      headers: [],
      rows: [],
      totalRows: 0,
      truncated: false,
    };
  }

  const sharedStrings: string[] = [];
  if (sharedStringsEntry) {
    const ssBuf = extractZipEntrySafe(buf, sharedStringsEntry);
    if (ssBuf) {
      const ssXml = ssBuf.toString("utf8");
      const siBlocks = ssXml.match(/<si[\s>][\s\S]*?<\/si>/g) ?? [];
      for (const si of siBlocks) {
        const parts = Array.from(
          si.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)
        ).map((m) => decodeXmlEntities(m[1] ?? ""));
        sharedStrings.push(parts.join(""));
      }
    }
  }

  const sheetBuf = extractZipEntrySafe(buf, sheetEntry);
  if (!sheetBuf) {
    return {
      kind: "table",
      headers: [],
      rows: [],
      totalRows: 0,
      truncated: true,
    };
  }

  const sheetXml = sheetBuf.toString("utf8");
  const rowMatches = sheetXml.match(/<row[\s>][\s\S]*?<\/row>/g) ?? [];
  const parsedRows: string[][] = [];
  let maxCols = 0;

  for (const rXml of rowMatches) {
    const cells: string[] = [];
    const cellMatches = Array.from(
      rXml.matchAll(/<c([^>]*)>([\s\S]*?)<\/c>/g)
    );

    for (const cm of cellMatches) {
      const attrs = cm[1] ?? "";
      const inner = cm[2] ?? "";
      const refMatch = attrs.match(/r="([A-Z]+\d+)"/i);
      const typeMatch = attrs.match(/t="([^"]+)"/);
      const colIdx = refMatch ? colRefToIndex(refMatch[1]) : cells.length;
      const cellType = typeMatch?.[1] ?? "";

      let val = "";
      if (cellType === "s") {
        const vMatch = inner.match(/<v>(\d+)<\/v>/);
        const idx = vMatch ? Number(vMatch[1]) : -1;
        val = sharedStrings[idx] ?? "";
      } else if (cellType === "inlineStr") {
        val = Array.from(inner.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g))
          .map((m) => decodeXmlEntities(m[1] ?? ""))
          .join("");
      } else {
        const vMatch = inner.match(/<v>([\s\S]*?)<\/v>/);
        val = vMatch ? decodeXmlEntities(vMatch[1] ?? "") : "";
      }

      while (cells.length < colIdx) cells.push("");
      cells[colIdx] = val;
    }

    if (cells.some((c) => c.length > 0)) {
      maxCols = Math.max(maxCols, cells.length);
      parsedRows.push(cells);
    }
  }

  const normalized = parsedRows.map((r) => {
    const copy = [...r];
    while (copy.length < maxCols) copy.push("");
    return copy;
  });

  const headers = normalized[0] ?? [];
  const bodyRows = normalized.slice(1);
  return {
    kind: "table",
    headers,
    rows: bodyRows.slice(0, MAX_TABLE_ROWS),
    totalRows: bodyRows.length,
    truncated: bodyRows.length > MAX_TABLE_ROWS,
  };
}

export function inspectStoredFile(
  filePath: string,
  extension: string
): InspectedFileResult {
  const ext = extension.toLowerCase();

  if (["png", "jpg", "jpeg", "webp", "gif"].includes(ext)) {
    return { kind: "image" };
  }
  if (ext === "pdf") {
    return { kind: "pdf" };
  }

  const buf = fs.readFileSync(filePath);

  if (ext === "txt" || ext === "md") {
    const truncated = buf.length > MAX_TEXT_PREVIEW_BYTES;
    const content = buf
      .subarray(0, MAX_TEXT_PREVIEW_BYTES)
      .toString("utf8");
    return { kind: "text", content, truncated };
  }

  if (ext === "json") {
    const truncated = buf.length > MAX_TEXT_PREVIEW_BYTES;
    const raw = buf.subarray(0, MAX_TEXT_PREVIEW_BYTES).toString("utf8");
    try {
      const pretty = JSON.stringify(JSON.parse(raw), null, 2);
      return { kind: "json", content: pretty, truncated };
    } catch {
      return { kind: "json", content: raw, truncated };
    }
  }

  if (ext === "csv") {
    const text = buf.subarray(0, MAX_TEXT_PREVIEW_BYTES).toString("utf8");
    return { kind: "table", ...parseCsvText(text) };
  }

  if (ext === "zip") {
    const all = readZipCentralDirectory(buf);
    const sliced = all.slice(0, MAX_ZIP_ENTRIES).map((e) => ({
      name: e.name,
      compressedSize: e.compressedSize,
      uncompressedSize: e.uncompressedSize,
      isDirectory: e.isDirectory,
    }));
    return {
      kind: "archive",
      entries: sliced,
      totalEntries: all.length,
      truncated: all.length > MAX_ZIP_ENTRIES,
    };
  }

  if (ext === "docx") {
    return inspectDocxBuffer(buf);
  }

  if (ext === "xlsx") {
    return inspectXlsxBuffer(buf);
  }

  return { kind: "text", content: "", truncated: false };
}
