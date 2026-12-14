import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { listReviews, resolveRange } from "@/lib/analytics";
import { Pagination } from "@/components/filters";
import { ExportButtons } from "@/components/admin-actions";
import { Badge, Card, EmptyState, MealBadge, PageHeader, SentimentBadge, Stars } from "@/components/ui";
import {
  CATEGORY_LABELS,
  COMPLAINT_CATEGORIES,
  MEALS,
  MEAL_LABELS,
  SENTIMENTS,
  formatDate,
  type ComplaintCategory,
  type MealType,
} from "@/lib/validation";

export const dynamic = "force-dynamic";

const selectClass =
  "focus-ring rounded-lg border border-navy-200 bg-white px-2 py-1.5 text-[11px] font-medium text-navy-700";

export default async function AdminReviewsPage({
  searchParams,
}: {
  searchParams: Promise<{
    from?: string;
    to?: string;
    meal?: string;
    sentiment?: string;
    category?: string;
    page?: string;
  }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const range = resolveRange(params.from, params.to);
  const page = Math.max(1, Number(params.page ?? "1") || 1);
  const limit = 20;

  const { rows, total } = await listReviews({
    range,
    meal: params.meal,
    sentiment: params.sentiment,
    category: params.category,
    limit,
    offset: (page - 1) * limit,
  });

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Feedback explorer"
        title="Student reviews"
        description={`${total} review${total === 1 ? "" : "s"} in the selected window. Filter by meal, sentiment or AI-assigned complaint category.`}
        actions={<ExportButtons from={range.from} to={range.to} />}
      />

      <Card className="p-4">
        <form method="get" action="/admin/reviews" className="flex flex-wrap items-end gap-2">
          <label className="text-[10px] font-semibold uppercase tracking-wider text-navy-400">
            From
            <input type="date" name="from" defaultValue={range.from} className="focus-ring mt-1 block rounded-lg border border-navy-200 px-2 py-1.5 text-xs font-normal text-navy-700" />
          </label>
          <label className="text-[10px] font-semibold uppercase tracking-wider text-navy-400">
            To
            <input type="date" name="to" defaultValue={range.to} className="focus-ring mt-1 block rounded-lg border border-navy-200 px-2 py-1.5 text-xs font-normal text-navy-700" />
          </label>
          <label className="text-[10px] font-semibold uppercase tracking-wider text-navy-400">
            Meal
            <select name="meal" defaultValue={params.meal ?? ""} className={`mt-1 block ${selectClass}`}>
              <option value="">All meals</option>
              {MEALS.map((meal) => (
                <option key={meal} value={meal}>
                  {MEAL_LABELS[meal]}
                </option>
              ))}
            </select>
          </label>
          <label className="text-[10px] font-semibold uppercase tracking-wider text-navy-400">
            Sentiment
            <select name="sentiment" defaultValue={params.sentiment ?? ""} className={`mt-1 block ${selectClass}`}>
              <option value="">All sentiment</option>
              {SENTIMENTS.map((sentiment) => (
                <option key={sentiment} value={sentiment} className="capitalize">
                  {sentiment}
                </option>
              ))}
            </select>
          </label>
          <label className="text-[10px] font-semibold uppercase tracking-wider text-navy-400">
            Category
            <select name="category" defaultValue={params.category ?? ""} className={`mt-1 block ${selectClass}`}>
              <option value="">All categories</option>
              {COMPLAINT_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {CATEGORY_LABELS[category]}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="focus-ring rounded-lg bg-navy-900 px-3 py-2 text-[11px] font-semibold text-white hover:bg-navy-800">
            Apply filters
          </button>
          <Link href="/admin/reviews" className="text-[10px] font-semibold text-navy-400 hover:text-navy-700">
            Reset
          </Link>
        </form>
      </Card>

      {rows.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon="search"
            title="No reviews match these filters"
            description="Try a wider date range or clear the meal/sentiment filters. Only records actually stored in the database are shown."
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-xs">
              <thead className="bg-navy-50/70 text-[10px] uppercase tracking-wider text-navy-400">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Student</th>
                  <th className="px-3 py-2.5 font-semibold">Meal / date</th>
                  <th className="px-3 py-2.5 font-semibold">Scores</th>
                  <th className="px-3 py-2.5 font-semibold">AI sentiment</th>
                  <th className="px-3 py-2.5 font-semibold">Feedback</th>
                  <th className="px-3 py-2.5 font-semibold">Photo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-100">
                {rows.map((review) => (
                  <tr key={review.id} className="align-top hover:bg-navy-50/40">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-navy-800">{review.studentName}</p>
                      {review.isDemo ? <Badge tone="amber">sample</Badge> : null}
                    </td>
                    <td className="px-3 py-3">
                      <MealBadge meal={review.mealType} />
                      <p className="mt-1 text-[10px] text-navy-400">{formatDate(review.reviewDate)}</p>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-1.5">
                        <Stars value={review.overall} />
                        <span className="text-[10px] font-semibold text-navy-600">{review.overall}</span>
                      </div>
                      <p className="mt-1 text-[10px] text-navy-400">
                        T{review.taste} · F{review.freshness} · Q{review.quantity} · C{review.cleanliness}
                      </p>
                    </td>
                    <td className="px-3 py-3">
                      <SentimentBadge sentiment={review.sentiment} confidence={review.confidence} />
                      {review.primaryCategory ? (
                        <p className="mt-1 text-[10px] text-navy-400">
                          {CATEGORY_LABELS[review.primaryCategory as ComplaintCategory] ?? review.primaryCategory}
                        </p>
                      ) : null}
                    </td>
                    <td className="max-w-[320px] px-3 py-3">
                      <p className="text-[11px] leading-relaxed text-navy-600">{review.comment}</p>
                      {review.suggestions ? (
                        <p className="mt-1 text-[10px] text-navy-400">Suggestion: {review.suggestions}</p>
                      ) : null}
                    </td>
                    <td className="px-3 py-3">
                      {review.primaryCategory && review.complaintFlagged ? (
                        <Badge tone="red">complaint</Badge>
                      ) : (
                        <span className="text-[10px] text-navy-300">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-navy-100 px-4 py-3">
            <Pagination
              page={page}
              total={total}
              limit={limit}
              path="/admin/reviews"
              params={{ from: range.from, to: range.to, meal: params.meal, sentiment: params.sentiment, category: params.category }}
            />
          </div>
        </Card>
      )}

      <Card className="p-4">
        <p className="text-[11px] leading-relaxed text-navy-500">
          <span className="font-semibold text-navy-700">Reading the table:</span> T/F/Q/C are the taste, freshness, quantity
          and cleanliness stars. Sentiment and category labels are model predictions with the confidence shown; the review
          text stays available so you can verify every automated decision.
        </p>
      </Card>
    </div>
  );
}
