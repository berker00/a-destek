"use client";

import {
  AlertOctagon,
  Archive,
  ArrowDownRight,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  CircleDot,
  Clock,
  Crown,
  Headphones,
  Minus,
  PauseCircle,
  Shield,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";

export function StatusBadge({ status }: { status: string }) {
  const { t } = useI18n();
  switch (status) {
    case "open":
      return (
        <span className="inline-flex items-center gap-1.5 rounded border border-zinc-950 bg-zinc-950 px-2 py-0.5 text-[11px] font-medium tracking-tight text-white">
          <CircleDot className="h-3 w-3" strokeWidth={1.75} />
          {t.status.open}
        </span>
      );
    case "in_progress":
      return (
        <span className="inline-flex items-center gap-1.5 rounded border border-zinc-800 bg-zinc-800 px-2 py-0.5 text-[11px] font-medium tracking-tight text-zinc-100">
          <Clock className="h-3 w-3" strokeWidth={1.75} />
          {t.status.in_progress}
        </span>
      );
    case "waiting_customer":
      return (
        <span className="inline-flex items-center gap-1.5 rounded border border-zinc-300 bg-zinc-200 px-2 py-0.5 text-[11px] font-medium tracking-tight text-zinc-900">
          <PauseCircle className="h-3 w-3" strokeWidth={1.75} />
          {t.status.waiting_customer}
        </span>
      );
    case "resolved":
      return (
        <span className="inline-flex items-center gap-1.5 rounded border border-zinc-300 bg-white px-2 py-0.5 text-[11px] font-medium tracking-tight text-zinc-700">
          <CheckCircle2 className="h-3 w-3" strokeWidth={1.75} />
          {t.status.resolved}
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 rounded border border-zinc-200 bg-zinc-100 px-2 py-0.5 text-[11px] font-medium tracking-tight text-zinc-500">
          <Archive className="h-3 w-3" strokeWidth={1.75} />
          {t.status.closed}
        </span>
      );
  }
}

export function PriorityBadge({ priority }: { priority: string }) {
  const { t } = useI18n();
  switch (priority) {
    case "urgent":
      return (
        <span className="inline-flex items-center gap-1 rounded border border-zinc-950 bg-zinc-950 px-1.5 py-0.5 text-[11px] font-medium uppercase tracking-wider text-white">
          <AlertOctagon className="h-3 w-3" strokeWidth={1.75} />
          {t.priority.urgent}
        </span>
      );
    case "high":
      return (
        <span className="inline-flex items-center gap-1 rounded border border-zinc-400 bg-zinc-100 px-1.5 py-0.5 text-[11px] font-medium uppercase tracking-wider text-zinc-900">
          <ArrowUpRight className="h-3 w-3" strokeWidth={1.75} />
          {t.priority.high}
        </span>
      );
    case "low":
      return (
        <span className="inline-flex items-center gap-1 rounded border border-dashed border-zinc-300 bg-zinc-50 px-1.5 py-0.5 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
          <ArrowDownRight className="h-3 w-3" strokeWidth={1.75} />
          {t.priority.low}
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 rounded border border-zinc-200 bg-white px-1.5 py-0.5 text-[11px] font-medium uppercase tracking-wider text-zinc-600">
          <Minus className="h-3 w-3" strokeWidth={1.75} />
          {t.priority.normal}
        </span>
      );
  }
}

export function TierBadge({ tier }: { tier: string }) {
  const { t } = useI18n();
  if (tier === "agency_lifetime") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded border border-zinc-950 bg-zinc-950 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider text-white">
        <Crown className="h-3 w-3" strokeWidth={1.75} />
        {t.tier.agency_lifetime}
      </span>
    );
  }
  if (tier === "pro_lifetime") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider text-white">
        <Shield className="h-3 w-3" strokeWidth={1.75} />
        {t.tier.pro_lifetime}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded border border-zinc-300 bg-zinc-100 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider text-zinc-700">
      <Shield className="h-3 w-3" strokeWidth={1.75} />
      {t.tier.community}
    </span>
  );
}

export function RoleBadge({
  role,
  compact = false,
}: {
  role: string;
  compact?: boolean;
}) {
  const { t } = useI18n();
  const label = t.roles[role] ?? role;
  const sizeCls = compact
    ? "px-1.5 py-0.5 text-[10px] gap-1"
    : "px-2 py-0.5 text-[11px] gap-1.5";
  const iconCls = compact ? "h-2.5 w-2.5 shrink-0" : "h-3 w-3 shrink-0";

  if (role === "owner") {
    return (
      <span
        className={`inline-flex items-center rounded border border-zinc-950 bg-zinc-950 font-medium tracking-tight text-white ${sizeCls}`}
      >
        <Crown className={iconCls} strokeWidth={1.75} />
        <span>{label}</span>
      </span>
    );
  }
  if (role === "admin") {
    return (
      <span
        className={`inline-flex items-center rounded border border-zinc-800 bg-zinc-800 font-medium tracking-tight text-zinc-100 ${sizeCls}`}
      >
        <Shield className={iconCls} strokeWidth={1.75} />
        <span>{label}</span>
      </span>
    );
  }
  if (role === "department_staff") {
    return (
      <span
        className={`inline-flex items-center rounded border border-zinc-300 bg-zinc-100 font-medium tracking-tight text-zinc-800 ${sizeCls}`}
      >
        <Building2 className={iconCls} strokeWidth={1.75} />
        <span>{label}</span>
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center rounded border border-zinc-300 bg-white font-medium tracking-tight text-zinc-800 ${sizeCls}`}
    >
      <Headphones className={iconCls} strokeWidth={1.75} />
      <span>{label}</span>
    </span>
  );
}

export function BrandMark({ className = "h-6 w-6" }: { className?: string }) {
  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src="/brand/icon.png"
      alt="A-Destek"
      className={`object-contain ${className}`}
    />
  );
}

export function BrandLogo({
  variant = "default",
  className = "h-6 w-auto",
}: {
  variant?: "default" | "slogan";
  className?: string;
}) {
  const src =
    variant === "slogan"
      ? "/brand/adestek-slogan.png"
      : "/brand/adestek.png";
  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={src}
      alt="A-Destek"
      className={`object-contain ${className}`}
    />
  );
}
