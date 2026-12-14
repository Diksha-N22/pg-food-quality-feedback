import type { Metadata } from "next";
import Link from "next/link";
import { requireStudent } from "@/lib/auth";
import { getStudentOverview } from "@/lib/analytics";
import { Badge, Card, EmptyState, MealBadge, PageHeader, SentimentBadge, Stars } from "@/components/ui";
import { Icon } from "@/components/icons";
import { CATEGORY_LABELS, formatDate, type ComplaintCategory } from "@/lib/validation";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "My reviews · MessPulse" };

export default async function MyReviewsPage() {
  const { student } = await requireStudent("/student/reviews");
  const overview = await getStudentOverview(student.id);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Feedback history"
        title="My reviews"
        description="Everything you have submitted, with the AI sentiment attached to each review."
        actions={
          <Link
            href="/student/review"
            className="focus-ring inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-brand-700"
          >
            <Icon name="star" className="h-4 w-4" /> New review
          </Link>
        }
      />

      {overview.reviews.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon="history"
            title="Your review history is empty"
            description="Once you submit a meal review it will be listed here with its star ratings, AI sentiment and photo analysis."
            action={
              <Link href="/student/review" className="rounded-lg bg-brand-600 px-3 py-2 text-[11px] font-semibold text-white">
                Rate your first meal
              </Link>
            }
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {overview.reviews.map((review) => (
            <Card key={review.id} className="overflow-hidden">
              <div className="flex flex-col gap-4 p-4 sm:flex-row">
                {review.image ? (
                  <a href={`/api/images/${review.image.id}?size=full`} target="_blank" rel="noreferrer" className="shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/api/images/${review.image.id}`}
                      alt="Meal photograph"
                      className="h-28 w-full rounded-xl border border-navy-100 object-cover sm:w-36"
                    />
                  </a>
                ) : null}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <MealBadge meal={review.mealType} />
                    <span className="text-[11px] text-navy-400">{formatDate(review.reviewDate)}</span>
                    <SentimentBadge sentiment={review.sentiment} confidence={review.confidence} />
                    {review.primaryCategory ? (
                      <Badge tone="slate">
                        {CATEGORY_LABELS[review.primaryCategory as ComplaintCategory] ?? review.primaryCategory}
                      </Badge>
                    ) : null}
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-navy-700">{review.comment}</p>
                  {review.suggestions ? (
                    <p className="mt-1 text-[11px] text-navy-400">
                      <span className="font-semibold text-navy-600">Suggestion:</span> {review.suggestions}
                    </p>
                  ) : null}
                  <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-[10px] text-navy-400 sm:grid-cols-5">
                    {[
                      ["Taste", review.taste],
                      ["Freshness", review.freshness],
                      ["Quantity", review.quantity],
                      ["Cleanliness", review.cleanliness],
                      ["Overall", review.overall],
                    ].map(([label, value]) => (
                      <span key={label as string} className="flex items-center gap-1">
                        {label}: <span className="font-semibold text-navy-700">{value}★</span>
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
                  <Stars value={review.overall} size="md" />
                  {review.image ? (
                    <div className="text-right">
                      <p className="text-[10px] uppercase tracking-wider text-navy-400">Photo quality</p>
                      <p className="text-sm font-bold text-navy-900">{review.image.qualityScore}/100</p>
                      {review.image.flagged ? (
                        <Badge tone="amber">Needs inspection</Badge>
                      ) : (
                        <Badge tone="brand">Clear photo</Badge>
                      )}
                    </div>
                  ) : null}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
