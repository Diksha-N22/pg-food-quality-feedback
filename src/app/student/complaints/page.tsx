import type { Metadata } from "next";
import { requireStudent } from "@/lib/auth";
import { getStudentOverview } from "@/lib/analytics";
import { ComplaintForm } from "@/components/complaint-form";
import { Badge, Card, EmptyState, PageHeader, SeverityBadge, StatusBadge } from "@/components/ui";
import { CATEGORY_LABELS, formatDateTime, type ComplaintCategory } from "@/lib/validation";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Complaints · MessPulse" };

export default async function StudentComplaintsPage() {
  const { student } = await requireStudent("/student/complaints");
  const overview = await getStudentOverview(student.id);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Problem reporting"
        title="Complaints"
        description="Report a food-quality problem or follow up on something the owner is already fixing."
      />

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr] lg:items-start">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-bold text-navy-900">Your complaints</p>
            <Badge tone={overview.openComplaints > 0 ? "amber" : "brand"}>
              {overview.openComplaints} open · {overview.complaints.length} total
            </Badge>
          </div>
          {overview.complaints.length === 0 ? (
            <div className="mt-3">
              <EmptyState
                icon="alert"
                title="No complaints raised"
                description="If something is wrong with a meal, report it here or tick the complaint option while reviewing a meal."
              />
            </div>
          ) : (
            <ul className="mt-3 space-y-3">
              {overview.complaints.map((complaint) => (
                <li key={complaint.id} className="rounded-xl border border-navy-100 p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="navy">{CATEGORY_LABELS[complaint.category as ComplaintCategory] ?? complaint.category}</Badge>
                    <SeverityBadge severity={complaint.severity} />
                    <StatusBadge status={complaint.status} />
                    <span className="ml-auto text-[10px] text-navy-400">{formatDateTime(complaint.createdAt)}</span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-navy-700">{complaint.description}</p>
                  {complaint.adminNote ? (
                    <p className="mt-2 rounded-lg bg-brand-50 px-3 py-2 text-[11px] text-brand-900">
                      <span className="font-semibold">Owner response:</span> {complaint.adminNote}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5">
          <p className="text-sm font-bold text-navy-900">Raise a new complaint</p>
          <p className="mb-3 text-[11px] text-navy-400">
            The triage model reads your description and assigns a category and severity signal for the owner.
          </p>
          <ComplaintForm />
        </Card>
      </div>
    </div>
  );
}
