import Link from "next/link";
import { Icon } from "@/components/icons";
import { daysAgoISO, todayISO } from "@/lib/validation";

export function DateRangeFilter({
  from,
  to,
  path,
  extra = {},
}: {
  from: string;
  to: string;
  path: string;
  extra?: Record<string, string | undefined>;
}) {
  const quickRanges = [
    { label: "7 days", from: daysAgoISO(6), to: todayISO() },
    { label: "30 days", from: daysAgoISO(29), to: todayISO() },
    { label: "90 days", from: daysAgoISO(89), to: todayISO() },
  ];

  const queryFor = (start: string, end: string) => {
    const params = new URLSearchParams();
    Object.entries(extra).forEach(([key, value]) => {
      if (value) params.set(key, value);
    });
    params.set("from", start);
    params.set("to", end);
    return `${path}?${params.toString()}`;
  };

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <form method="get" action={path} className="flex flex-wrap items-end gap-2">
        {Object.entries(extra)
          .filter(([, value]) => Boolean(value))
          .map(([key, value]) => (
            <input key={key} type="hidden" name={key} value={value} />
          ))}
        <label className="text-[10px] font-semibold uppercase tracking-wider text-navy-400">
          From
          <input
            type="date"
            name="from"
            defaultValue={from}
            className="focus-ring mt-1 block rounded-lg border border-navy-200 px-2 py-1.5 text-xs font-normal text-navy-700"
          />
        </label>
        <label className="text-[10px] font-semibold uppercase tracking-wider text-navy-400">
          To
          <input
            type="date"
            name="to"
            defaultValue={to}
            className="focus-ring mt-1 block rounded-lg border border-navy-200 px-2 py-1.5 text-xs font-normal text-navy-700"
          />
        </label>
        <button
          type="submit"
          className="focus-ring inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3 py-2 text-[11px] font-semibold text-white hover:bg-navy-800"
        >
          <Icon name="filter" className="h-3.5 w-3.5" /> Apply
        </button>
      </form>
      <div className="flex gap-1">
        {quickRanges.map((range) => {
          const active = range.from === from && range.to === to;
          return (
            <Link
              key={range.label}
              href={queryFor(range.from, range.to)}
              className={`rounded-lg border px-2.5 py-1.5 text-[10px] font-semibold transition ${
                active
                  ? "border-brand-300 bg-brand-50 text-brand-700"
                  : "border-navy-200 bg-white text-navy-500 hover:border-navy-300"
              }`}
            >
              {range.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export function Pagination({
  page,
  total,
  limit,
  path,
  params,
}: {
  page: number;
  total: number;
  limit: number;
  path: string;
  params: Record<string, string | undefined>;
}) {
  const pages = Math.max(1, Math.ceil(total / limit));
  if (pages <= 1) return null;

  const build = (target: number) => {
    const search = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) search.set(key, value);
    });
    search.set("page", String(target));
    return `${path}?${search.toString()}`;
  };

  return (
    <div className="flex items-center justify-between gap-2 text-[11px] text-navy-500">
      <span>
        Page {page} of {pages} · {total} records
      </span>
      <div className="flex gap-1.5">
        {page > 1 ? (
          <Link href={build(page - 1)} className="rounded-lg border border-navy-200 px-3 py-1.5 font-semibold hover:border-navy-300">
            Previous
          </Link>
        ) : null}
        {page < pages ? (
          <Link href={build(page + 1)} className="rounded-lg border border-navy-200 px-3 py-1.5 font-semibold hover:border-navy-300">
            Next
          </Link>
        ) : null}
      </div>
    </div>
  );
}
