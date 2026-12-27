"use client";

import { useEffect, useState } from "react";
import {
  Archive,
  Check,
  Copy,
  Download,
  FileText,
  Folder,
  X,
} from "lucide-react";
import {
  apiFetch,
  getAgentAttachmentUrl,
  type AttachmentDto,
} from "@/lib/api";
import { useI18n } from "@/lib/i18n";

type InspectionPayload =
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
      entries: Array<{
        name: string;
        compressedSize: number;
        uncompressedSize: number;
        isDirectory: boolean;
      }>;
      totalEntries: number;
      truncated: boolean;
    };

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

interface FileInspectorModalProps {
  attachment: AttachmentDto | null;
  onClose: () => void;
}

export function FileInspectorModal({
  attachment,
  onClose,
}: FileInspectorModalProps) {
  const { locale } = useI18n();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [inspection, setInspection] = useState<InspectionPayload | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!attachment) {
      setInspection(null);
      setError(null);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);

    let active = true;
    setLoading(true);
    setError(null);
    setInspection(null);

    apiFetch<{ inspection: InspectionPayload }>(
      `/v1/attachments/${attachment.id}/inspect`
    )
      .then((res) => {
        if (active) setInspection(res.inspection);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : locale === "tr"
                ? "Dosya incelenemedi."
                : "Failed to inspect file."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [attachment, onClose, locale]);

  if (!attachment) return null;

  const previewUrl = getAgentAttachmentUrl(attachment.id, false);
  const downloadUrl = getAgentAttachmentUrl(attachment.id, true);

  async function handleCopyText(text: string) {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-zinc-950/92 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      {/* Top Monochrome Toolbar */}
      <div
        className="flex items-center justify-between border-b border-zinc-800 bg-zinc-950 px-5 py-3 text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex min-w-0 items-center gap-3">
          <span className="rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-zinc-200">
            .{attachment.extension}
          </span>
          <span className="truncate font-mono text-xs font-medium text-zinc-100">
            {attachment.originalName}
          </span>
          <span className="shrink-0 font-mono text-[11px] text-zinc-400">
            {formatBytes(attachment.sizeBytes)}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {(inspection?.kind === "text" || inspection?.kind === "json") && (
            <button
              type="button"
              onClick={() => void handleCopyText(inspection.content)}
              className="inline-flex items-center gap-1.5 rounded border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-100 hover:border-zinc-400"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5" strokeWidth={1.75} />
              ) : (
                <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
              )}
              {locale === "tr" ? "Metni Kopyala" : "Copy Text"}
            </button>
          )}
          <a
            href={downloadUrl}
            className="inline-flex items-center gap-1.5 rounded border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-100 hover:border-zinc-400 hover:text-white"
          >
            <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
            {locale === "tr" ? "İndir" : "Download"}
          </a>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex h-8 w-8 items-center justify-center rounded border border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-zinc-400 hover:text-white"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      {/* Stage */}
      <div className="flex flex-1 items-center justify-center overflow-auto p-6">
        <div
          className="flex max-h-full w-full max-w-5xl items-center justify-center"
          onClick={(e) => e.stopPropagation()}
        >
          {loading && (
            <div className="rounded border border-zinc-800 bg-zinc-900 px-6 py-4 font-mono text-xs text-zinc-300">
              {locale === "tr"
                ? "Dosya güvenli biçimde inceleniyor..."
                : "Inspecting file safely..."}
            </div>
          )}

          {error && (
            <div className="rounded border border-zinc-700 bg-zinc-900 px-6 py-4 text-xs text-zinc-200">
              {error}
            </div>
          )}

          {!loading && !error && inspection?.kind === "image" && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewUrl}
              alt={attachment.originalName}
              className="max-h-[82vh] max-w-full rounded border border-zinc-800 bg-zinc-900 object-contain shadow-2xl"
            />
          )}

          {!loading && !error && inspection?.kind === "pdf" && (
            <iframe
              src={previewUrl}
              title={attachment.originalName}
              className="h-[82vh] w-full rounded border border-zinc-800 bg-white shadow-2xl"
            />
          )}

          {!loading &&
            !error &&
            (inspection?.kind === "text" || inspection?.kind === "json") && (
              <div className="flex max-h-[82vh] w-full flex-col overflow-hidden rounded border border-zinc-800 bg-zinc-900">
                <pre className="flex-1 overflow-auto p-5 font-mono text-xs leading-relaxed text-zinc-100">
                  {inspection.content ||
                    (locale === "tr" ? "(Boş dosya)" : "(Empty file)")}
                </pre>
                {inspection.truncated && (
                  <div className="border-t border-zinc-800 bg-zinc-950 px-4 py-2 font-mono text-[11px] text-zinc-400">
                    {locale === "tr"
                      ? "İlk 200 KB görüntülendi. Tamamı için dosyayı indirebilirsiniz."
                      : "Showing first 200 KB. Download to view full file."}
                  </div>
                )}
              </div>
            )}

          {!loading && !error && inspection?.kind === "document" && (
            <div className="flex max-h-[82vh] w-full max-w-3xl flex-col overflow-hidden rounded border border-zinc-300 bg-white text-zinc-950 shadow-2xl">
              <div className="border-b border-zinc-200 bg-zinc-50 px-6 py-3 font-mono text-[11px] uppercase tracking-wider text-zinc-500">
                {locale === "tr"
                  ? "Word Belge Önizlemesi (Salt Okunur)"
                  : "Word Document Preview (Read-Only)"}
              </div>
              <div className="flex-1 space-y-3 overflow-auto p-8 text-sm leading-relaxed">
                {inspection.paragraphs.length === 0 ? (
                  <p className="text-xs text-zinc-400">
                    {locale === "tr"
                      ? "Belgede okunabilir metin bulunamadı."
                      : "No readable text paragraphs found in document."}
                  </p>
                ) : (
                  inspection.paragraphs.map((p, idx) => (
                    <p key={idx} className="whitespace-pre-wrap text-zinc-900">
                      {p}
                    </p>
                  ))
                )}
              </div>
            </div>
          )}

          {!loading && !error && inspection?.kind === "table" && (
            <div className="flex max-h-[82vh] w-full flex-col overflow-hidden rounded border border-zinc-300 bg-white text-zinc-950 shadow-2xl">
              <div className="flex items-center justify-between border-b border-zinc-200 bg-zinc-50 px-5 py-3 font-mono text-[11px] text-zinc-600">
                <span>
                  {locale === "tr" ? "Tablo Önizlemesi" : "Table Preview"}
                </span>
                <span>
                  {inspection.rows.length} / {inspection.totalRows}{" "}
                  {locale === "tr" ? "satır" : "rows"}
                </span>
              </div>
              <div className="flex-1 overflow-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="sticky top-0 bg-zinc-950 text-white">
                    <tr>
                      {inspection.headers.map((h, i) => (
                        <th
                          key={i}
                          className="border-b border-zinc-800 px-3 py-2 font-mono font-medium"
                        >
                          {h || `Col ${i + 1}`}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {inspection.rows.map((row, rIdx) => (
                      <tr key={rIdx} className="hover:bg-zinc-50">
                        {row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className="border-r border-zinc-100 px-3 py-2 font-mono text-zinc-800 last:border-r-0"
                          >
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {!loading && !error && inspection?.kind === "archive" && (
            <div className="flex max-h-[82vh] w-full max-w-3xl flex-col overflow-hidden rounded border border-zinc-300 bg-white text-zinc-950 shadow-2xl">
              <div className="flex items-center justify-between border-b border-zinc-200 bg-zinc-50 px-5 py-3 font-mono text-[11px] text-zinc-600">
                <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-900">
                  <Archive className="h-3.5 w-3.5" strokeWidth={1.75} />
                  {locale === "tr"
                    ? "ZIP Arşiv İçeriği (Çıkarılmadan İncelendi)"
                    : "ZIP Archive Contents (Inspected Without Extraction)"}
                </span>
                <span>
                  {inspection.totalEntries}{" "}
                  {locale === "tr" ? "öğe" : "entries"}
                </span>
              </div>
              <div className="flex-1 divide-y divide-zinc-100 overflow-auto">
                {inspection.entries.length === 0 ? (
                  <div className="p-6 text-center text-xs text-zinc-400">
                    {locale === "tr" ? "Boş arşiv." : "Empty archive."}
                  </div>
                ) : (
                  inspection.entries.map((entry, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-4 px-5 py-2.5 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2 font-mono text-zinc-900">
                        {entry.isDirectory ? (
                          <Folder
                            className="h-3.5 w-3.5 shrink-0 text-zinc-500"
                            strokeWidth={1.75}
                          />
                        ) : (
                          <FileText
                            className="h-3.5 w-3.5 shrink-0 text-zinc-500"
                            strokeWidth={1.75}
                          />
                        )}
                        <span className="truncate">{entry.name}</span>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] text-zinc-500">
                        {entry.isDirectory
                          ? "DIR"
                          : formatBytes(entry.uncompressedSize)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
