"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

export interface MonoSelectOption {
  value: string;
  label: string;
}

interface MonoSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: MonoSelectOption[];
  placeholder?: string;
  icon?: React.ReactNode;
  size?: "sm" | "md";
  align?: "left" | "right";
  className?: string;
  disabled?: boolean;
}

export function MonoSelect({
  value,
  onChange,
  options,
  placeholder,
  icon,
  size = "sm",
  align = "left",
  className = "",
  disabled = false,
}: MonoSelectProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const selected = options.find((o) => o.value === value);
  const displayLabel = selected?.label ?? placeholder ?? "Select";

  const sizeClasses =
    size === "md"
      ? "h-9 px-3 text-sm"
      : "h-8 px-2.5 text-xs";

  return (
    <div ref={rootRef} className={`relative inline-block ${className}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`flex w-full items-center justify-between gap-2 rounded border bg-white font-medium text-zinc-900 transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${sizeClasses} ${
          open
            ? "border-zinc-950 ring-1 ring-zinc-950"
            : "border-zinc-300 hover:border-zinc-950"
        }`}
      >
        <span className="flex min-w-0 items-center gap-1.5 truncate">
          {icon && <span className="shrink-0 text-zinc-500">{icon}</span>}
          <span className="truncate">{displayLabel}</span>
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-zinc-500 transition-transform ${
            open ? "rotate-180 text-zinc-950" : ""
          }`}
          strokeWidth={1.75}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className={`absolute z-40 mt-1 max-h-60 min-w-full overflow-y-auto rounded border border-zinc-900 bg-white py-1 shadow-[0_10px_28px_rgba(0,0,0,0.14)] ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          {options.map((opt) => {
            const active = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-3 px-3 py-1.5 text-left text-xs transition-colors ${
                  active
                    ? "bg-zinc-950 font-medium text-white"
                    : "text-zinc-800 hover:bg-zinc-100 hover:text-zinc-950"
                }`}
              >
                <span className="truncate whitespace-nowrap">{opt.label}</span>
                {active && (
                  <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
