import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getAdminAnalytics, resolveRange } from "@/lib/analytics";
import { DateRangeFilter } from "@/components/filters";
import { ExportButtons, SampleDataManager } from "@/components/admin-actions";
import {
  MealRatingChart,
  ParameterRadar,
  RatingTrendChart,
  SentimentDoughnut,
  SentimentTrendChart,
  CategoryBarChart,
} from "@/components/charts";
import {
  Badge,
  Card,
  EmptyState,
  MealBadge,
  Meter,
  Notice,
  PageHeader,
  SentimentBadge,
  StatCard,
  Stars,
} from "@/components/ui";
import { Icon } from "@/components/icons";
import { CATEGORY_LABELS, formatDate, type ComplaintCategory } from "@/lib/validation";

export const dynamic = "force-dynamic";

const alertTone = {
  critical: "border-rose-200 bg-rose-50/80 text-rose-900",
  warning: "border-amber-200 bg-amber-50/80 text-amber-900",
  info: "border-sky-200 bg-sky-50/70 text-sky-900",
} as const;

const alertIcon = { critical: "alert", warning: "alert", info: "sparkles" } as const;

export default async function AdminOverviewPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const range = resolveRange(params.from, params.to);
  const analytics = await getAdminAnalytics(range);

  const dailyLabels = analytics.daily.map((point) =>
    new Date(`${point.date}T00:00:00Z`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", timeZone: "UTC" }),
  );

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Owner console"
        title="Kitchen quality overview"
        description={`Analysis window ${formatDate(range.from)} → ${formatDate(range.to)}. Every number is calculated from stored reviews, complaints and image checks.`}
        actions={
          <div className="flex flex-col items-start gap-2 sm:items-end">
            <DateRangeFilter from={range.from} to={range.to} path="/admin" />
            <ExportButtons from={range.from} to={range.to} />
          </div>
        }
      />

      <div className="grid gap-3 lg:grid-cols-[1fr_260px]">
        <div className="grid gap-2 sm:grid-cols-2">
          {analytics.alerts.slice(0, 3).map((alert) => (
            <div
              key={`${alert.level}-${alert.title}`}
              className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 text-[11px] leading-relaxed ${alertTone[alert.level]}`}
            >
              <Icon name={alertIcon[alert.level]} className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                <span className="block font-semibold">{alert.title}</span>
                {alert.detail}
              </span>
            </div>
          ))}
          {analytics.alerts.length === 0 ? (
            <Notice tone="success" title="No quality alerts">
              Ratings are stable and no recurring complaints were detected for this period.
            </Notice>
          ) : null}
        </div>
        <SampleDataManager hasDemoData={analytics.hasDemoData} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Student reviews"
          value={analytics.reviewCount}
          icon="star"
          hint={`${analytics.studentCount} student${analytics.studentCount === 1 ? "" : "s"} in this period`}
        />
        <StatCard
          label="Avg. food quality"
          value={analytics.reviewCount > 0 ? `${analytics.avgOverall.toFixed(2)}★` : "—"}
          icon="leaf"
          tone="navy"
          hint={
            analytics.reviewCount > 0
              ? `Taste ${analytics.parameterAverages.taste.toFixed(1)} · Freshness ${analytics.parameterAverages.freshness.toFixed(1)}`
              : "No ratings recorded yet"
          }
          trend={
            analytics.reviewCount > 0 && analytics.previousAvg > 0
              ? { value: `${analytics.overallDelta >= 0 ? "+" : ""}${analytics.overallDelta.toFixed(2)} WoW`, positive: analytics.overallDelta >= 0 }
              : undefined
          }
        />
        <StatCard
          label="Positive feedback"
          value={`${analytics.sentimentPercentages.positive}%`}
          icon="chart"
          tone="brand"
          hint={`${analytics.sentimentCounts.positive} positive · ${analytics.sentimentCounts.negative} negative · ${analytics.sentimentCounts.neutral} neutral`}
        />
        <StatCard
          label="Open complaints"
          value={analytics.openComplaints}
          icon="alert"
          tone={analytics.openComplaints > 0 ? "amber" : "brand"}
          hint={`${analytics.complaintTotal} reported · ${analytics.resolvedComplaints} resolved`}
        />
      </div>

      {analytics.reviewCount === 0 ? (
        <Card className="p-6">
          <EmptyState
            title="No reviews in this analysis window"
            description="Widen the date range, invite students to review their meals, or load the clearly-labelled demonstration dataset to explore the dashboard. Nothing on this page is invented — all figures come from the database."
            icon="chart"
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Link href="/admin/reviews" className="rounded-lg bg-navy-900 px-3 py-2 text-[11px] font-semibold text-white">
                  Browse all reviews
                </Link>
                <Link href="/admin/reports" className="rounded-lg border border-navy-200 bg-white px-3 py-2 text-[11px] font-semibold text-navy-700">
                  Report options
                </Link>
              </div>
            }
          />
        </Card>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
            <Card className="p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-bold text-navy-900">Rating trend</p>
                  <p className="text-[11px] text-navy-400">Daily average overall rating (last 14 days)</p>
                </div>
                <Badge tone={analytics.slope < -0.03 ? "red" : "brand"}>
                  slope {analytics.slope.toFixed(3)}/day
                </Badge>
              </div>
              <div className="mt-3">
                <RatingTrendChart labels={dailyLabels} average={analytics.daily.map((point) => point.average)} />
              </div>
            </Card>

            <Card className="p-5">
              <p className="text-sm font-bold text-navy-900">Feedback sentiment</p>
              <p className="text-[11px] text-navy-400">
                Naive Bayes predictions · avg confidence {analytics.averageConfidence.toFixed(0)}%
              </p>
              <SentimentDoughnut
                positive={analytics.sentimentCounts.positive}
                negative={analytics.sentimentCounts.negative}
                neutral={analytics.sentimentCounts.neutral}
              />
              <div className="grid grid-cols-3 gap-2 border-t border-navy-100 pt-3 text-center">
                {[
                  ["Positive", analytics.sentimentCounts.positive, "text-brand-700"],
                  ["Negative", analytics.sentimentCounts.negative, "text-rose-600"],
                  ["Neutral", analytics.sentimentCounts.neutral, "text-amber-600"],
                ].map(([label, value, color]) => (
                  <div key={label as string}>
                    <p className={`text-sm font-bold ${color}`}>{value as number}</p>
                    <p className="text-[10px] uppercase tracking-wider text-navy-400">{label as string}</p>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="p-5">
              <p className="text-sm font-bold text-navy-900">Ratings by meal</p>
              <p className="text-[11px] text-navy-400">Overall, taste and freshness averages (out of 5)</p>
              <div className="mt-3">
                <MealRatingChart rows={analytics.mealBreakdown} />
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2 border-t border-navy-100 pt-3">
                {analytics.mealBreakdown.map((meal) => (
                  <div key={meal.meal} className="rounded-lg bg-navy-50/60 p-2 text-center">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-navy-400">{meal.label}</p>
                    <p className="text-sm font-bold text-navy-900">{meal.count > 0 ? `${meal.overall.toFixed(2)}★` : "—"}</p>
                    <p className="text-[10px] text-navy-400">{meal.count} reviews</p>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-5">
              <p className="text-sm font-bold text-navy-900">Parameter profile</p>
              <p className="text-[11px] text-navy-400">Where the kitchen is strong and where it is slipping</p>
              <ParameterRadar
                taste={analytics.parameterAverages.taste}
                freshness={analytics.parameterAverages.freshness}
                quantity={analytics.parameterAverages.quantity}
                cleanliness={analytics.parameterAverages.cleanliness}
              />
              <div className="space-y-2">
                {[
                  ["Taste", analytics.parameterAverages.taste],
                  ["Freshness", analytics.parameterAverages.freshness],
                  ["Quantity", analytics.parameterAverages.quantity],
                  ["Cleanliness", analytics.parameterAverages.cleanliness],
                ].map(([label, value]) => (
                  <div key={label as string}>
                    <div className="flex justify-between text-[10px] text-navy-500">
                      <span>{label as string}</span>
                      <span className="font-semibold text-navy-800">{(value as number).toFixed(2)}/5</span>
                    </div>
                    <Meter value={((value as number) / 5) * 100} tone={(value as number) < 3 ? "red" : (value as number) < 3.8 ? "amber" : "brand"} />
                  </div>
                ))}
              </div>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-bold text-navy-900">Complaint hotspots</p>
                  <p className="text-[11px] text-navy-400">Reported complaints + categories of negative reviews</p>
                </div>
                <Link href="/admin/complaints" className="text-[10px] font-semibold text-brand-700 hover:underline">
                  Manage →
                </Link>
              </div>
              {analytics.categories.length === 0 ? (
                <div className="mt-3">
                  <EmptyState icon="leaf" title="No complaints" description="No complaint categories were recorded in this period." />
                </div>
              ) : (
                <>
                  <div className="mt-2">
                    <CategoryBarChart
                      labels={analytics.categories.slice(0, 7).map((category) => category.label)}
                      values={analytics.categories.slice(0, 7).map((category) => category.count)}
                    />
                  </div>
                  <ul className="space-y-1.5 border-t border-navy-100 pt-2">
                    {analytics.categories.slice(0, 3).map((category) => (
                      <li key={category.category} className="flex items-center justify-between text-[11px]">
                        <span className="text-navy-600">{category.label}</span>
                        <span className="font-semibold text-navy-900">
                          {category.count} {category.recent > 0 ? <span className="text-rose-500">· {category.recent} new this week</span> : null}
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </Card>

            <Card className="p-5">
              <p className="text-sm font-bold text-navy-900">Weekly sentiment mix</p>
              <p className="text-[11px] text-navy-400">Positive, negative and neutral counts per week</p>
              <div className="mt-3">
                <SentimentTrendChart
                  labels={analytics.weekly.map((week) =>
                    new Date(`${week.weekOf}T00:00:00Z`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", timeZone: "UTC" }),
                  )}
                  positive={analytics.weekly.map((week) => week.positive)}
                  negative={analytics.weekly.map((week) => week.negative)}
                  neutral={analytics.weekly.map((week) => week.neutral)}
                  height={240}
                />
              </div>
              <p className="mt-1 text-[10px] text-navy-400">
                {analytics.weekly.length > 0
                  ? `${analytics.weekly.length} week${analytics.weekly.length > 1 ? "s" : ""} of data · latest week ${analytics.weekly[analytics.weekly.length - 1]?.average.toFixed(2)}★`
                  : "No weekly data yet"}
              </p>
            </Card>
          </div>

          <Card className="overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4">
              <div>
                <p className="text-sm font-bold text-navy-900">Latest student feedback</p>
                <p className="text-[11px] text-navy-400">Most recent submissions with AI sentiment</p>
              </div>
              <Link href="/admin/reviews" className="text-[10px] font-semibold text-brand-700 hover:underline">
                All reviews →
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-xs">
                <thead className="bg-navy-50/60 text-[10px] uppercase tracking-wider text-navy-400">
                  <tr>
                    <th className="px-5 py-2 font-semibold">Student</th>
                    <th className="px-3 py-2 font-semibold">Meal</th>
                    <th className="px-3 py-2 font-semibold">Rating</th>
                    <th className="px-3 py-2 font-semibold">Sentiment</th>
                    <th className="px-3 py-2 font-semibold">Feedback</th>
                    <th className="px-5 py-2 font-semibold">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-navy-100">
                  {analytics.recentReviews.map((review) => (
                    <tr key={review.id} className="align-top hover:bg-navy-50/40">
                      <td className="px-5 py-3 font-semibold text-navy-800">{review.studentName}</td>
                      <td className="px-3 py-3">
                        <MealBadge meal={review.mealType} />
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-1.5">
                          <Stars value={review.overall} />
                          <span className="text-[10px] text-navy-400">{review.overall}/5</span>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <SentimentBadge sentiment={review.sentiment} confidence={review.confidence} />
                      </td>
                      <td className="max-w-[280px] px-3 py-3">
                        <p className="line-clamp-2 text-[11px] leading-relaxed text-navy-500">{review.comment}</p>
                        {review.primaryCategory ? (
                          <p className="mt-1 text-[10px] text-navy-400">
                            {CATEGORY_LABELS[review.primaryCategory as ComplaintCategory] ?? review.primaryCategory}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-5 py-3 text-[10px] text-navy-400">{formatDate(review.reviewDate)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold text-navy-900">Photos needing inspection</p>
                <Badge tone={analytics.flaggedImageCount > 0 ? "amber" : "brand"}>
                  {analytics.flaggedImageCount} flagged / {analytics.imageCount}
                </Badge>
              </div>
              {analytics.flaggedImages.length === 0 ? (
                <p className="mt-3 rounded-xl border border-dashed border-navy-200 bg-navy-50/40 p-3 text-[11px] text-navy-400">
                  No uploaded photographs were flagged in this period. Image checks evaluate technical quality only.
                </p>
              ) : (
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {analytics.flaggedImages.slice(0, 6).map((image) => (
                    <a
                      key={image.id}
                      href={`/api/images/${image.id}?size=full`}
                      target="_blank"
                      rel="noreferrer"
                      className="group overflow-hidden rounded-lg border border-navy-100"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/api/images/${image.id}`} alt="Flagged meal" className="h-20 w-full object-cover" />
                      <div className="bg-white px-2 py-1.5">
                        <p className="truncate text-[10px] font-semibold text-navy-700">{image.flags[0]?.replaceAll("_", " ") ?? "inspect"}</p>
                        <p className="text-[9px] text-navy-400">
                          {image.studentName} · {formatDate(image.reviewDate)}
                        </p>
                      </div>
                    </a>
                  ))}
                </div>
              )}
              <Link href="/admin/images" className="mt-3 inline-flex items-center gap-1 text-[10px] font-semibold text-brand-700 hover:underline">
                Open photo gallery <Icon name="arrow" className="h-3 w-3" />
              </Link>
            </Card>

            <Card className="p-5">
              <p className="text-sm font-bold text-navy-900">AI-written summaries</p>
              <p className="text-[11px] text-navy-400">
                Generated from computed statistics on {new Date(analytics.summary.generatedAt).toLocaleString("en-IN")} — not free-form
                generation.
              </p>
              <div className="mt-3 space-y-3">
                <div className="rounded-xl bg-navy-50/60 p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-navy-500">Daily summary</p>
                  <ul className="mt-1 space-y-1 text-[11px] leading-relaxed text-navy-600">
                    {analytics.summary.daily.map((line) => (
                      <li key={line}>• {line}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl bg-brand-50/70 p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-brand-700">Weekly summary</p>
                  <ul className="mt-1 space-y-1 text-[11px] leading-relaxed text-brand-900/80">
                    {analytics.summary.weekly.map((line) => (
                      <li key={line}>• {line}</li>
                    ))}
                  </ul>
                </div>
              </div>
              <Link href="/admin/insights" className="mt-3 inline-flex items-center gap-1 text-[10px] font-semibold text-brand-700 hover:underline">
                Model card & full insights <Icon name="arrow" className="h-3 w-3" />
              </Link>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
