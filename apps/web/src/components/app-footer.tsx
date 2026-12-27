"use client";

export const APP_VERSION = "0.1.0";

export function AppFooter() {
  return (
    <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-zinc-200 bg-white px-4 py-2 text-[11px] text-zinc-500 sm:px-6">
      <div className="flex items-center gap-2">
        <span className="font-medium text-zinc-800">A-Destek</span>
        <span className="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-zinc-600">
          v{APP_VERSION}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
          Powered by
        </span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/atlas-software.png"
          alt="Atlas Software"
          className="h-[22px] w-auto object-contain"
        />
      </div>
    </footer>
  );
}
