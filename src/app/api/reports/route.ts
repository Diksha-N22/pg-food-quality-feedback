import { getCurrentUser } from "@/lib/auth";
import { getAdminAnalytics, listComplaints, listReviews, resolveRange } from "@/lib/analytics";
import { getModelCard } from "@/lib/ai/nlp";
import { csvResponse, toCsv } from "@/lib/csv";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Authentication required." }, { status: 401 });
  if (user.role !== "admin") return Response.json({ error: "Owner access required." }, { status: 403 });

  const url = new URL(request.url);
  const range = resolveRange(url.searchParams.get("from") ?? undefined, url.searchParams.get("to") ?? undefined);
  const type = url.searchParams.get("type") ?? "reviews";
  const format = url.searchParams.get("format") === "json" ? "json" : "csv";
  const stamp = `${range.from}_to_${range.to}`;

  if (type === "reviews") {
    const { rows } = await listReviews({ range, limit: 5000 });
    const records = rows.map((row) => ({
      reviewId: row.id,
      date: row.reviewDate,
      student: row.studentName,
      meal: row.mealType,
      taste: row.taste,
      freshness: row.freshness,
      quantity: row.quantity,
      cleanliness: row.cleanliness,
      overall: row.overall,
      sentiment: row.sentiment,
      sentimentConfidence: row.confidence,
      complaintCategory: row.primaryCategory ?? "",
      comment: row.comment,
      suggestions: row.suggestions ?? "",
      sampleRecord: row.isDemo,
      submittedAt: row.createdAt.toISOString(),
    }));
    if (format === "json") return Response.json({ range, total: records.length, records });
    return csvResponse(`food-reviews_${stamp}.csv`, records, `MessPulse review export | range ${range.from} to ${range.to}`);
  }

  if (type === "complaints") {
    const rows = await listComplaints({ limit: 5000 });
    const records = rows
      .filter((row) => {
        const date = row.createdAt.toISOString().slice(0, 10);
        return date >= range.from && date <= range.to;
      })
      .map((row) => ({
        complaintId: row.id,
        raisedOn: row.createdAt.toISOString(),
        student: row.studentName,
        room: row.roomNo ?? "",
        category: row.category,
        description: row.description,
        aiSeverity: row.severity,
        status: row.status,
        adminNote: row.adminNote ?? "",
        sampleRecord: row.isDemo,
      }));
    if (format === "json") return Response.json({ range, total: records.length, records });
    return csvResponse(`complaints_${stamp}.csv`, records, `MessPulse complaint export | range ${range.from} to ${range.to}`);
  }

  const analytics = await getAdminAnalytics(range);
  const model = getModelCard();
  if (format === "json") {
    const { flaggedImages, recentReviews } = analytics;
    return Response.json({
      range,
      generatedAt: new Date().toISOString(),
      kpis: {
        reviews: analytics.reviewCount,
        averageRating: analytics.avgOverall,
        sentiment: analytics.sentimentCounts,
        complaints: analytics.complaintTotal,
        openComplaints: analytics.openComplaints,
        images: analytics.imageCount,
        flaggedImages: analytics.flaggedImageCount,
      },
      parameters: analytics.parameterAverages,
      meals: analytics.mealBreakdown,
      weekly: analytics.weekly,
      categories: analytics.categories,
      themes: analytics.themes,
      alerts: analytics.alerts,
      summaries: analytics.summary,
      flaggedImages,
      recentReviews,
      model: {
        sentiment: model.sentiment,
        complaint: model.complaint,
        limitations: model.limitations,
      },
    });
  }

  const kpiRows = [
    { metric: "Period from", value: range.from },
    { metric: "Period to", value: range.to },
    { metric: "Total reviews", value: analytics.reviewCount },
    { metric: "Average overall rating", value: analytics.avgOverall },
    { metric: "Average taste", value: analytics.parameterAverages.taste },
    { metric: "Average freshness", value: analytics.parameterAverages.freshness },
    { metric: "Average quantity", value: analytics.parameterAverages.quantity },
    { metric: "Average cleanliness", value: analytics.parameterAverages.cleanliness },
    { metric: "Positive feedback", value: analytics.sentimentCounts.positive },
    { metric: "Negative feedback", value: analytics.sentimentCounts.negative },
    { metric: "Neutral feedback", value: analytics.sentimentCounts.neutral },
    { metric: "Complaints reported", value: analytics.complaintTotal },
    { metric: "Open complaints", value: analytics.openComplaints },
    { metric: "Food photos uploaded", value: analytics.imageCount },
    { metric: "Photos flagged for inspection", value: analytics.flaggedImageCount },
    { metric: "Week-over-week rating change", value: analytics.overallDelta },
    { metric: "Sentiment model", value: `${model.sentiment.version} (validation accuracy ${model.sentiment.metrics.accuracy})` },
  ];
  const weeklyRows = analytics.weekly.map((week) => ({ section: "weekly", ...week }));
  const categoryRows = analytics.categories.map((category) => ({ section: "category", ...category }));
  const summaryText = ["DAILY SUMMARY", ...analytics.summary.daily, "", "WEEKLY SUMMARY", ...analytics.summary.weekly].join("\n");
  const combined = [
    "MESSPULSE AI FOOD QUALITY REPORT",
    "",
    summaryText,
    "",
    "KEY METRICS",
    toCsv(kpiRows),
    "",
    "WEEKLY TREND",
    toCsv(weeklyRows),
    "",
    "COMPLAINT CATEGORIES",
    toCsv(categoryRows),
  ].join("\n");

  return new Response(combined, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="food-quality-report_${stamp}.csv"`,
    },
  });
}
