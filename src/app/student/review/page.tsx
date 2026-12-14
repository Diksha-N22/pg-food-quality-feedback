import type { Metadata } from "next";
import { requireStudent } from "@/lib/auth";
import { ReviewForm } from "@/components/review-form";
import { PageHeader, Notice } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Rate a meal · MessPulse" };

export default async function NewReviewPage() {
  const { student } = await requireStudent("/student/review");

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Student feedback"
        title="Rate your meal"
        description="Every review runs through the sentiment model and, if you attach a photo, the image quality checker. Results appear instantly."
      />
      <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr] lg:items-start">
        <ReviewForm studentName={student.name} roomNo={student.roomNo} />
        <aside className="space-y-3 lg:sticky lg:top-20">
          <Notice tone="info" title="What happens after you submit">
            <ul className="mt-1 space-y-1.5">
              <li>1. Your review and star ratings are stored in the PostgreSQL database.</li>
              <li>2. The NLP model predicts sentiment and the likely complaint category.</li>
              <li>3. Uploaded photos are validated, re-encoded without metadata and measured for brightness, focus and palette.</li>
              <li>4. The owner sees it immediately in the dashboard and reports.</li>
            </ul>
          </Notice>
          <Notice tone="warning" title="Be honest, not perfect">
            Reviews are most useful when they describe what you actually tasted and saw. Repeated false complaints are
            visible to the owner.
          </Notice>
          <Notice tone="danger" title="Safety disclaimer">
            Automated image checks cannot confirm freshness, contamination or safety. If you suspect spoiled food, report
            it to the owner immediately and do not eat it.
          </Notice>
        </aside>
      </div>
    </div>
  );
}
