import type { ReactNode } from "react";
import { Icon, type IconName } from "@/components/icons";

export function Card({
  children,
  className = "",
  as: Tag = "div",
  id,
}: {
  children: ReactNode;
  className?: string;
  as?: "div" | "section" | "article" | "li";
  id?: string;
}) {
  return (
    <Tag id={id} className={`card ${className}`}>
      {children}
    </Tag>
  );
}

const TONES: Record<string, string> = {
  brand: "bg-brand-50 text-brand-700 ring-brand-200",
  red: "bg-rose-50 text-rose-700 ring-rose-200",
  amber: "bg-amber-50 text-amber-700 ring-amber-200",
  blue: "bg-sky-50 text-sky-700 ring-sky-200",
  slate: "bg-slate-100 text-slate-600 ring-slate-200",
  navy: "bg-navy-50 text-navy-700 ring-navy-200",
  purple: "bg-violet-50 text-violet-700 ring-violet-200",
};

export function Badge({
  children,
  tone = "slate",
  className = "",
}: {
  children: ReactNode;
  tone?: keyof typeof TONES | string;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${
        TONES[tone] ?? TONES.slate
      } ${className}`}
    >
      {children}
    </span>
  );
}

export function SentimentBadge({ sentiment, confidence }: { sentiment: string; confidence?: number }) {
  const tone = sentiment === "positive" ? "brand" : sentiment === "negative" ? "red" : "amber";
  return (
    <Badge tone={tone}>
      <span className="capitalize">{sentiment}</span>
      {typeof confidence === "number" ? (
        <span className="opacity-70">{Math.round(confidence * 100)}%</span>
      ) : null}
    </Badge>
  );
}

export function MealBadge({ meal }: { meal: string }) {
  return <Badge tone="navy" className="capitalize">{meal}</Badge>;
}

export function StatusBadge({ status }: { status: string }) {
  const tone = status === "resolved" ? "brand" : status === "in_review" ? "blue" : "amber";
  const label = status === "in_review" ? "In review" : status.charAt(0).toUpperCase() + status.slice(1);
  return <Badge tone={tone}>{label}</Badge>;
}

export function SeverityBadge({ severity }: { severity: string }) {
  const tone = severity === "high" ? "red" : severity === "medium" ? "amber" : "slate";
  return <Badge tone={tone} className="capitalize">{severity}</Badge>;
}

export function Stars({ value, size = "sm" }: { value: number; size?: "sm" | "md" | "lg" }) {
  const dimensions = size === "lg" ? "h-5 w-5" : size === "md" ? "h-4 w-4" : "h-3.5 w-3.5";
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <svg
          key={star}
          viewBox="0 0 24 24"
          className={`${dimensions} ${star <= Math.round(value) ? "text-amber-400" : "text-slate-200"}`}
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="m12 2.8 2.9 6 6.6.9-4.8 4.7 1.2 6.6-5.9-3.2-5.9 3.2 1.2-6.6L2.5 9.7l6.6-.9Z" />
        </svg>
      ))}
    </span>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "brand",
  trend,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon: IconName;
  tone?: "brand" | "navy" | "amber" | "red" | "purple";
  trend?: { value: string; positive: boolean };
}) {
  const iconTone: Record<string, string> = {
    brand: "bg-brand-50 text-brand-700",
    navy: "bg-navy-50 text-navy-600",
    amber: "bg-amber-50 text-amber-600",
    red: "bg-rose-50 text-rose-600",
    purple: "bg-violet-50 text-violet-600",
  };
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-navy-400">{label}</p>
        <span className={`grid h-9 w-9 place-items-center rounded-xl ${iconTone[tone]}`}>
          <Icon name={icon} className="h-[18px] w-[18px]" />
        </span>
      </div>
      <div className="mt-3 flex items-end gap-2">
        <p className="text-2xl font-bold tracking-tight text-navy-900">{value}</p>
        {trend ? (
          <span
            className={`mb-1 text-[11px] font-semibold ${trend.positive ? "text-brand-600" : "text-rose-600"}`}
          >
            {trend.value}
          </span>
        ) : null}
      </div>
      {hint ? <div className="mt-1 text-xs text-navy-400">{hint}</div> : null}
    </Card>
  );
}

export function EmptyState({
  title,
  description,
  icon = "leaf",
  action,
}: {
  title: string;
  description: string;
  icon?: IconName;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-navy-200 bg-navy-50/40 px-6 py-10 text-center">
      <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white text-brand-600 shadow-sm">
        <Icon name={icon} className="h-5 w-5" />
      </span>
      <p className="mt-3 text-sm font-semibold text-navy-800">{title}</p>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-navy-400">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function Notice({
  tone = "info",
  title,
  children,
}: {
  tone?: "info" | "warning" | "danger" | "success";
  title?: string;
  children: ReactNode;
}) {
  const styles: Record<string, string> = {
    info: "border-sky-200 bg-sky-50/70 text-sky-900",
    warning: "border-amber-200 bg-amber-50/80 text-amber-900",
    danger: "border-rose-200 bg-rose-50/80 text-rose-900",
    success: "border-brand-200 bg-brand-50/80 text-brand-900",
  };
  return (
    <div className={`rounded-xl border px-4 py-3 text-xs leading-relaxed ${styles[tone]}`}>
      {title ? <p className="mb-1 text-[13px] font-semibold">{title}</p> : null}
      {children}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow ? (
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">{eyebrow}</p>
        ) : null}
        <h1 className="mt-1 text-xl font-bold tracking-tight text-navy-900 sm:text-2xl">{title}</h1>
        {description ? <p className="mt-1 max-w-2xl text-sm text-navy-400">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function Avatar({ name, className = "" }: { name: string; className?: string }) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
  return (
    <span
      className={`grid h-9 w-9 shrink-0 place-items-center rounded-full bg-navy-800 text-xs font-bold text-white ${className}`}
    >
      {initials || "S"}
    </span>
  );
}

export function Meter({ value, tone = "brand" }: { value: number; tone?: "brand" | "amber" | "red" }) {
  const color = tone === "brand" ? "bg-brand-500" : tone === "amber" ? "bg-amber-400" : "bg-rose-500";
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
      <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}
