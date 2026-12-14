import Link from "next/link";
import type { Metadata } from "next";
import { requireStudent } from "@/lib/auth";
import { getStudentOverview } from "@/lib/analytics";
import { Avatar, Badge, Card, EmptyState, MealBadge, PageHeader, SentimentBadge, StatCard, Stars } from "@/components/ui";
import { Icon } from "@/components/icons";
import { MEAL_LABELS, formatDate, firstName } from "@/lib/validation";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Student overview · MessPulse" };

const MEALS = ["breakfast", "lunch", "dinner"] as const;

export default async function StudentDashboardPage() {
  const { student } = await requireStudent();
  const overview = await getStudentOverview(student.id);
  const today = new Date().toISOString().slice(0, 10);
  const recent = overview.reviews.slice(0, 4);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={new Date().toLocaleDateString("en-IN", { weekday: "long", day: "2-digit", month: "long" })}
        title={`Hello, ${firstName(student.name)}`}
        description="Your feedback goes straight to the kitchen dashboard. Rate today's meals while they are fresh in mind."
        actions={
          <Link
            href="/student/review"
            className="focus-ring inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-brand-700"
          >
            <Icon name="star" className="h-4 w-4" /> Rate a meal
          </Link>
        }
      />

      {overview.reviewedToday.length < 3 ? (
        <div className="overflow-hidden rounded-2xl bg-gradient-to-r from-navy-900 via-navy-800 to-brand-800 p-4 text-white sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/10 text-brand-300">
                <Icon name="camera" className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-bold">
                  {overview.reviewedToday.length === 0
                    ? "Give feedback on today's meal"
                    : "You have reviewed one meal today — thank you!"}
                </p>
                <p className="mt-0.5 max-w-xl text-[11px] leading-relaxed text-navy-200">
                  Rate the stars, write a line about how it tasted, and optionally snap a photo of your plate. The trained
                  sentiment model analyses your words instantly and the PG owner sees it on their dashboard.
                </p>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <Link
                href="/student/review"
                className="focus-ring inline-flex items-center gap-1.5 rounded-xl bg-brand-500 px-4 py-2.5 text-xs font-semibold text-white hover:bg-brand-400"
              >
                <Icon name="star" className="h-4 w-4" /> Give feedback now
              </Link>
              <Link
                href="/guide"
                className="focus-ring inline-flex items-center gap-1.5 rounded-xl border border-white/20 px-3 py-2.5 text-xs font-semibold text-white hover:bg-white/10"
              >
                How it works
              </Link>
            </div>
          </div>
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Reviews submitted" value={overview.totalReviews} icon="star" hint="All time" />
        <StatCard
          label="Average rating you give"
          value={overview.totalReviews > 0 ? `${overview.averageGiven.toFixed(1)}★` : "—"}
          icon="chart"
          tone="navy"
          hint={overview.totalReviews > 0 ? "Across your overall ratings" : "Submit your first review"}
        />
        <StatCard
          label="Positive reviews"
          value={overview.positiveGiven}
          icon="leaf"
          tone="brand"
          hint={overview.negativeGiven > 0 ? `${overview.negativeGiven} negative · ${overview.totalReviews - overview.positiveGiven - overview.negativeGiven} neutral` : "Keep the feedback coming"}
        />
        <StatCard
          label="Open complaints"
          value={overview.openComplaints}
          icon="alert"
          tone={overview.openComplaints > 0 ? "amber" : "brand"}
          hint={`${overview.complaints.length} raised in total`}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-navy-900">Today&apos;s meals</p>
              <p className="text-[11px] text-navy-400">{formatDate(today)} · tap a meal to review it</p>
            </div>
            <Badge tone={overview.reviewedToday.length === 3 ? "brand" : "amber"}>
              {overview.reviewedToday.length}/3 reviewed
            </Badge>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {MEALS.map((meal) => {
              const reviewed = overview.reviewedToday.includes(meal);
              return (
                <Link
                  key={meal}
                  href="/student/review"
                  className={`group rounded-xl border p-3 transition ${
                    reviewed
                      ? "border-brand-200 bg-brand-50/60"
                      : "border-navy-100 bg-white hover:border-brand-300 hover:bg-brand-50/30"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold capitalize text-navy-800">{MEAL_LABELS[meal]}</span>
                    <span
                      className={`grid h-5 w-5 place-items-center rounded-full ${
                        reviewed ? "bg-brand-600 text-white" : "bg-navy-50 text-navy-300 group-hover:bg-brand-100 group-hover:text-brand-700"
                      }`}
                    >
                      {reviewed ? <Icon name="check" className="h-3 w-3" /> : <Icon name="star" className="h-3 w-3" />}
                    </span>
                  </div>
                  <p className="mt-1 text-[10px] text-navy-400">
                    {reviewed ? "Reviewed — thank you" : "Not reviewed yet"}
                  </p>
                </Link>
              );
            })}
          </div>

          <div className="mt-4 rounded-xl bg-navy-900 p-4 text-white">
            <div className="flex items-start gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-500/20 text-brand-300">
                <Icon name="sparkles" className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-semibold">How your words are analysed</p>
                <p className="mt-1 text-[11px] leading-relaxed text-navy-200">
                  A Multinomial Naive Bayes model trained on labelled PG food feedback predicts sentiment and the likely
                  complaint category. It reads wording such as &quot;cold&quot;, &quot;stale&quot; or &quot;freshly cooked&quot; — so
                  describe what you actually experienced.
                </p>
                <Link href="/student/review" className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-brand-300 hover:underline">
                  Write a review <Icon name="arrow" className="h-3 w-3" />
                </Link>
              </div>
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <p className="text-sm font-bold text-navy-900">Your recent feedback</p>
          {recent.length === 0 ? (
            <div className="mt-3">
              <EmptyState
                icon="star"
                title="No reviews yet"
                description="Your submitted reviews, AI sentiment and any photos will appear here."
                action={
                  <Link href="/student/review" className="rounded-lg bg-brand-600 px-3 py-2 text-[11px] font-semibold text-white">
                    Write your first review
                  </Link>
                }
              />
            </div>
          ) : (
            <ul className="mt-3 space-y-3">
              {recent.map((review) => (
                <li key={review.id} className="rounded-xl border border-navy-100 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <MealBadge meal={review.mealType} />
                      <span className="text-[10px] text-navy-400">{formatDate(review.reviewDate)}</span>
                    </div>
                    <SentimentBadge sentiment={review.sentiment} confidence={review.confidence} />
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <Stars value={review.overall} />
                    <span className="text-[10px] text-navy-400">{review.overall}/5</span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-navy-500">{review.comment}</p>
                </li>
              ))}
            </ul>
          )}
          {recent.length > 0 ? (
            <Link href="/student/reviews" className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-brand-700 hover:underline">
              View all reviews <Icon name="arrow" className="h-3 w-3" />
            </Link>
          ) : null}
        </Card>
      </div>

      <Card className="flex flex-col items-start justify-between gap-3 p-5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <Avatar name={student.name} />
          <div>
            <p className="text-xs font-semibold text-navy-900">{student.email}</p>
            <p className="text-[10px] text-navy-400">
              {student.roomNo ? `Room ${student.roomNo}` : "Room not set"} · Joined{" "}
              {student.createdAt.toLocaleDateString("en-IN", { month: "short", year: "numeric" })}
            </p>
          </div>
        </div>
        <Link href="/student/complaints" className="text-[11px] font-semibold text-brand-700 hover:underline">
          Raise or track a complaint →
        </Link>
      </Card>
    </div>
  );
}
