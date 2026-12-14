import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { listComplaints } from "@/lib/analytics";
import { ComplaintActions } from "@/components/admin-actions";
import { Badge, Card, EmptyState, PageHeader, SeverityBadge, StatusBadge } from "@/components/ui";
import { CATEGORY_LABELS, formatDateTime, type ComplaintCategory } from "@/lib/validation";

export const dynamic = "force-dynamic";

const STATUS_FILTERS = [
  { value: "", label: "All" },
  { value: "open", label: "Open" },
  { value: "in_review", label: "In review" },
  { value: "resolved", label: "Resolved" },
];

export default async function AdminComplaintsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const rows = await listComplaints({ status: params.status, limit: 300 });

  const counts = {
    all: rows.length,
    open: rows.filter((row) => row.status === "open").length,
    high: rows.filter((row) => row.severity === "high" && row.status !== "resolved").length,
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Complaint desk"
        title="Complaint analysis & resolution"
        description="Every complaint raised from a review or the student portal, with the triage model's category and severity signal."
        actions={
          <Link href="/admin/reports" className="rounded-lg border border-navy-200 bg-white px-3 py-2 text-[11px] font-semibold text-navy-700 hover:border-brand-300">
            Export complaints
          </Link>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-navy-400">In this view</p>
          <p className="mt-1 text-xl font-bold text-navy-900">{counts.all}</p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-navy-400">Open</p>
          <p className="mt-1 text-xl font-bold text-amber-600">{counts.open}</p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-navy-400">High severity unresolved</p>
          <p className="mt-1 text-xl font-bold text-rose-600">{counts.high}</p>
        </Card>
      </div>

      <Card className="flex flex-wrap items-center gap-1.5 p-3">
        <span className="mr-1 text-[10px] font-semibold uppercase tracking-wider text-navy-400">Filter</span>
        {STATUS_FILTERS.map((filter) => {
          const active = (params.status ?? "") === filter.value;
          return (
            <Link
              key={filter.value}
              href={filter.value ? `/admin/complaints?status=${filter.value}` : "/admin/complaints"}
              className={`rounded-lg px-2.5 py-1.5 text-[10px] font-semibold transition ${
                active ? "bg-navy-900 text-white" : "bg-navy-50 text-navy-500 hover:bg-navy-100"
              }`}
            >
              {filter.label}
            </Link>
          );
        })}
      </Card>

      {rows.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon="leaf"
            title="No complaints in this view"
            description="When a student reports a problem through the review form or the complaint portal, it appears here with AI triage details."
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {rows.map((complaint) => (
            <Card key={complaint.id} className="p-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="navy">{CATEGORY_LABELS[complaint.category as ComplaintCategory] ?? complaint.category}</Badge>
                <SeverityBadge severity={complaint.severity} />
                <StatusBadge status={complaint.status} />
                {complaint.isDemo ? <Badge tone="slate">sample</Badge> : null}
                <span className="ml-auto text-[10px] text-navy-400">{formatDateTime(complaint.createdAt)}</span>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-navy-500">
                <span className="font-semibold text-navy-800">{complaint.studentName}</span>
                {complaint.roomNo ? <span>· Room {complaint.roomNo}</span> : null}
                {complaint.reviewId ? (
                  <Link href="/admin/reviews" className="text-brand-700 hover:underline">
                    · linked review
                  </Link>
                ) : (
                  <span>· raised from complaint portal</span>
                )}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-navy-700">{complaint.description}</p>

              <ComplaintActions id={complaint.id} status={complaint.status} adminNote={complaint.adminNote} />
            </Card>
          ))}
        </div>
      )}

      <Card className="p-4 text-[11px] leading-relaxed text-navy-500">
        <span className="font-semibold text-navy-700">Triage model note:</span> severity is a keyword-assisted signal from
        the complaint text (for example &quot;hair&quot;, &quot;insect&quot;, &quot;spoiled&quot;). It helps prioritise work but is not a
        food-safety assessment. Log the action you took in the owner note so students can follow the resolution.
      </Card>
    </div>
  );
}
