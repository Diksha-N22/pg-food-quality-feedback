import { and, asc, count, desc, eq, gte, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import { aiAnalysis, complaints, foodImages, foodReviews, students } from "@/db/schema";
import { extractThemes } from "@/lib/ai/nlp";
import {
  CATEGORY_LABELS,
  MEALS,
  MEAL_LABELS,
  type ComplaintCategory,
  type MealType,
  type Sentiment,
  daysAgoISO,
  todayISO,
} from "@/lib/validation";

export type DateRange = { from: string; to: string };

export function resolveRange(from?: string, to?: string): DateRange {
  const iso = /^\d{4}-\d{2}-\d{2}$/;
  return {
    from: from && iso.test(from) ? from : daysAgoISO(29),
    to: to && iso.test(to) ? to : todayISO(),
  };
}

function average(values: number[]): number {
  if (values.length === 0) return 0;
  return Math.round((values.reduce((acc, value) => acc + value, 0) / values.length) * 100) / 100;
}

function shiftDate(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function weekStart(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  const day = date.getUTCDay();
  const diff = (day + 6) % 7; // Monday-based week
  date.setUTCDate(date.getUTCDate() - diff);
  return date.toISOString().slice(0, 10);
}

/** Ordinary least-squares slope of y over day index — used for declining-trend alerts. */
function linearSlope(points: { x: number; y: number }[]): number {
  if (points.length < 2) return 0;
  const n = points.length;
  const sumX = points.reduce((acc, point) => acc + point.x, 0);
  const sumY = points.reduce((acc, point) => acc + point.y, 0);
  const sumXY = points.reduce((acc, point) => acc + point.x * point.y, 0);
  const sumXX = points.reduce((acc, point) => acc + point.x * point.x, 0);
  const denominator = n * sumXX - sumX * sumX;
  if (denominator === 0) return 0;
  return (n * sumXY - sumX * sumY) / denominator;
}

type ReviewRow = {
  id: string;
  studentId: string;
  studentName: string;
  mealType: string;
  reviewDate: string;
  taste: number;
  freshness: number;
  quantity: number;
  cleanliness: number;
  overall: number;
  comment: string;
  suggestions: string | null;
  sentiment: string;
  confidence: number;
  primaryCategory: string | null;
  complaintFlagged: boolean;
  createdAt: Date;
  isDemo: boolean;
};

const reviewSelection = {
  id: foodReviews.id,
  studentId: foodReviews.studentId,
  studentName: students.name,
  mealType: foodReviews.mealType,
  reviewDate: foodReviews.reviewDate,
  taste: foodReviews.tasteRating,
  freshness: foodReviews.freshnessRating,
  quantity: foodReviews.quantityRating,
  cleanliness: foodReviews.cleanlinessRating,
  overall: foodReviews.overallRating,
  comment: foodReviews.comment,
  suggestions: foodReviews.suggestions,
  sentiment: foodReviews.sentiment,
  confidence: foodReviews.sentimentConfidence,
  primaryCategory: foodReviews.primaryCategory,
  complaintFlagged: foodReviews.complaintFlagged,
  createdAt: foodReviews.createdAt,
  isDemo: foodReviews.isDemo,
};

async function fetchReviews(range: DateRange): Promise<ReviewRow[]> {
  return db
    .select(reviewSelection)
    .from(foodReviews)
    .innerJoin(students, eq(foodReviews.studentId, students.id))
    .where(and(gte(foodReviews.reviewDate, range.from), lte(foodReviews.reviewDate, range.to)))
    .orderBy(desc(foodReviews.reviewDate), desc(foodReviews.createdAt));
}

export type ComplaintRow = {
  id: string;
  studentName: string;
  roomNo: string | null;
  category: string;
  description: string;
  severity: string;
  status: string;
  adminNote: string | null;
  reviewId: string | null;
  createdAt: Date;
  isDemo: boolean;
};

async function fetchComplaints(range: DateRange): Promise<ComplaintRow[]> {
  return db
    .select({
      id: complaints.id,
      studentName: students.name,
      roomNo: students.roomNo,
      category: complaints.category,
      description: complaints.description,
      severity: complaints.severity,
      status: complaints.status,
      adminNote: complaints.adminNote,
      reviewId: complaints.reviewId,
      createdAt: complaints.createdAt,
      isDemo: complaints.isDemo,
    })
    .from(complaints)
    .innerJoin(students, eq(complaints.studentId, students.id))
    .where(
      and(
        gte(sql`${complaints.createdAt}::date`, range.from),
        lte(sql`${complaints.createdAt}::date`, range.to),
      ),
    )
    .orderBy(desc(complaints.createdAt));
}

export type FlaggedImageRow = {
  id: string;
  reviewId: string;
  studentName: string;
  reviewDate: string;
  mealType: string;
  detectedCategory: string;
  categoryConfidence: number;
  qualityScore: number;
  brightness: number;
  sharpness: number;
  colorfulness: number;
  flags: string[];
  dominantColors: string[];
  flagged: boolean;
  isDemo: boolean;
  createdAt: Date;
};

async function fetchImages(range: DateRange): Promise<FlaggedImageRow[]> {
  return db
    .select({
      id: foodImages.id,
      reviewId: foodImages.reviewId,
      studentName: students.name,
      reviewDate: foodReviews.reviewDate,
      mealType: foodReviews.mealType,
      detectedCategory: foodImages.detectedCategory,
      categoryConfidence: foodImages.categoryConfidence,
      qualityScore: foodImages.qualityScore,
      brightness: foodImages.brightness,
      sharpness: foodImages.sharpness,
      colorfulness: foodImages.colorfulness,
      flags: foodImages.flags,
      dominantColors: foodImages.dominantColors,
      flagged: foodImages.flagged,
      isDemo: foodImages.isDemo,
      createdAt: foodImages.createdAt,
    })
    .from(foodImages)
    .innerJoin(foodReviews, eq(foodImages.reviewId, foodReviews.id))
    .innerJoin(students, eq(foodImages.studentId, students.id))
    .where(and(gte(foodReviews.reviewDate, range.from), lte(foodReviews.reviewDate, range.to)))
    .orderBy(desc(foodReviews.reviewDate), desc(foodImages.createdAt));
}

export type AdminAnalytics = Awaited<ReturnType<typeof getAdminAnalytics>>;

export async function getAdminAnalytics(range: DateRange) {
  const [reviews, complaintRows, imageRows] = await Promise.all([
    fetchReviews(range),
    fetchComplaints(range),
    fetchImages(range),
  ]);

  const sentimentCounts: Record<Sentiment, number> = { positive: 0, negative: 0, neutral: 0 };
  for (const review of reviews) {
    if (review.sentiment in sentimentCounts) sentimentCounts[review.sentiment as Sentiment] += 1;
  }
  const reviewCount = reviews.length;
  const percent = (value: number) => (reviewCount === 0 ? 0 : Math.round((value / reviewCount) * 1000) / 10);

  const avgOverall = average(reviews.map((review) => review.overall));
  const parameterAverages = {
    taste: average(reviews.map((review) => review.taste)),
    freshness: average(reviews.map((review) => review.freshness)),
    quantity: average(reviews.map((review) => review.quantity)),
    cleanliness: average(reviews.map((review) => review.cleanliness)),
    overall: avgOverall,
  };

  const mealBreakdown = MEALS.map((meal: MealType) => {
    const subset = reviews.filter((review) => review.mealType === meal);
    return {
      meal,
      label: MEAL_LABELS[meal],
      count: subset.length,
      overall: average(subset.map((review) => review.overall)),
      taste: average(subset.map((review) => review.taste)),
      freshness: average(subset.map((review) => review.freshness)),
      quantity: average(subset.map((review) => review.quantity)),
      cleanliness: average(subset.map((review) => review.cleanliness)),
      positive: subset.filter((review) => review.sentiment === "positive").length,
      negative: subset.filter((review) => review.sentiment === "negative").length,
      neutral: subset.filter((review) => review.sentiment === "neutral").length,
    };
  });

  // Daily series for the last 14 days of the selected range.
  const daily = Array.from({ length: 14 }, (_, index) => shiftDate(range.to, -(13 - index))).map(
    (date) => {
      const subset = reviews.filter((review) => review.reviewDate === date);
      return {
        date,
        count: subset.length,
        average: average(subset.map((review) => review.overall)),
        negative: subset.filter((review) => review.sentiment === "negative").length,
      };
    },
  );

  // Weekly buckets (Monday-based) spanning the selected range.
  const weeklyMap = new Map<
    string,
    { ratings: number[]; count: number; positive: number; negative: number; neutral: number }
  >();
  for (const review of reviews) {
    const key = weekStart(review.reviewDate);
    const bucket = weeklyMap.get(key) ?? { ratings: [], count: 0, positive: 0, negative: 0, neutral: 0 };
    bucket.ratings.push(review.overall);
    bucket.count += 1;
    bucket[review.sentiment as Sentiment] += 1;
    weeklyMap.set(key, bucket);
  }
  const weekly = [...weeklyMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([weekOf, bucket]) => ({
      weekOf,
      count: bucket.count,
      average: average(bucket.ratings),
      positive: bucket.positive,
      negative: bucket.negative,
      neutral: bucket.neutral,
    }));

  // Category counts: reported complaints + categories predicted for negative reviews.
  const categoryCounts = new Map<string, number>();
  for (const complaint of complaintRows) {
    categoryCounts.set(complaint.category, (categoryCounts.get(complaint.category) ?? 0) + 1);
  }
  for (const review of reviews) {
    if (review.sentiment === "negative" && review.primaryCategory) {
      categoryCounts.set(review.primaryCategory, (categoryCounts.get(review.primaryCategory) ?? 0) + 1);
    }
  }
  const categories = [...categoryCounts.entries()]
    .map(([category, count]) => ({
      category,
      label: CATEGORY_LABELS[category as ComplaintCategory] ?? category,
      count,
      recent: complaintRows.filter(
        (complaint) => complaint.category === category && complaint.createdAt >= new Date(Date.now() - 7 * 86400000),
      ).length,
    }))
    .sort((a, b) => b.count - a.count);

  const negativeTexts = [
    ...reviews.filter((review) => review.sentiment === "negative").map((review) => review.comment),
    ...complaintRows.map((complaint) => complaint.description),
  ];
  const themes = extractThemes(negativeTexts);

  // Period-over-period comparison for declining trend detection.
  const currentStart = shiftDate(range.to, -6);
  const previousStart = shiftDate(range.to, -13);
  const current = reviews.filter((review) => review.reviewDate >= currentStart);
  const previous = reviews.filter(
    (review) => review.reviewDate >= previousStart && review.reviewDate < currentStart,
  );
  const currentAvg = average(current.map((review) => review.overall));
  const previousAvg = average(previous.map((review) => review.overall));
  const overallDelta = Math.round((currentAvg - previousAvg) * 100) / 100;

  const dailyAverages = daily
    .filter((point) => point.count > 0)
    .map((point, index) => ({ x: index, y: point.average }));
  const slope = Math.round(linearSlope(dailyAverages) * 1000) / 1000;

  const alerts: { level: "critical" | "warning" | "info"; title: string; detail: string }[] = [];
  if (current.length > 0 && previous.length > 0 && overallDelta <= -0.3) {
    alerts.push({
      level: "critical",
      title: "Overall rating is declining",
      detail: `Last 7 days average ${currentAvg.toFixed(2)}★ vs ${previousAvg.toFixed(2)}★ the week before (${overallDelta.toFixed(
        2,
      )}).`,
    });
  }
  if (slope <= -0.03) {
    alerts.push({
      level: "warning",
      title: "Negative rating trajectory",
      detail: `Daily average rating trend slope is ${slope.toFixed(3)} stars/day across the last 14 days.`,
    });
  }
  for (const meal of mealBreakdown) {
    if (meal.count >= 2 && meal.overall > 0 && meal.overall < 3.2) {
      alerts.push({
        level: "warning",
        title: `${meal.label} is underperforming`,
        detail: `${meal.label} averages ${meal.overall.toFixed(2)}★ across ${meal.count} reviews in the selected period.`,
      });
    }
  }
  const topComplaint = categories[0];
  if (topComplaint && topComplaint.count >= 2) {
    alerts.push({
      level: "info",
      title: "Recurring complaint theme",
      detail: `${topComplaint.label} appears ${topComplaint.count} times and needs a targeted fix.`,
    });
  }
  if (reviews.length === 0) {
    alerts.push({
      level: "info",
      title: "No reviews in this period",
      detail: "Adjust the date filter or invite students to submit a review — the dashboard will populate automatically.",
    });
  }

  const openComplaints = complaintRows.filter((complaint) => complaint.status !== "resolved").length;
  const flaggedImages = imageRows.filter((image) => image.flagged);
  const latestDate = reviews[0]?.reviewDate ?? range.to;
  const latestReviews = reviews.filter((review) => review.reviewDate === latestDate);

  const generatedAt = new Date();
  const summaryLines = {
    daily: [
      `${latestReviews.length} review${latestReviews.length === 1 ? "" : "s"} recorded on ${latestDate}; average overall rating ${average(
        latestReviews.map((review) => review.overall),
      ).toFixed(2)}★.`,
      `Sentiment split for that day — positive ${latestReviews.filter((r) => r.sentiment === "positive").length}, negative ${latestReviews.filter((r) => r.sentiment === "negative").length}, neutral ${latestReviews.filter((r) => r.sentiment === "neutral").length}.`,
      flaggedImages.length > 0
        ? `${flaggedImages.length} food photo(s) in the selected period are flagged for manual inspection.`
        : "No food photos are flagged for manual inspection in the selected period.",
    ],
    weekly: [
      `Selected period: ${range.from} → ${range.to} with ${reviewCount} reviews from ${new Set(reviews.map((review) => review.studentId)).size} students.`,
      `Average rating ${avgOverall.toFixed(2)}★; freshness ${parameterAverages.freshness.toFixed(2)}★ and cleanliness ${parameterAverages.cleanliness.toFixed(2)}★ are the key quality levers.`,
      `Complaints: ${complaintRows.length} reported, ${openComplaints} still open. ${
        categories[0] ? `Most frequent category: ${categories[0].label} (${categories[0].count}).` : "No recurring category yet."
      }`,
      current.length > 0 && previous.length > 0
        ? `Week-over-week movement: ${overallDelta >= 0 ? "+" : ""}${overallDelta.toFixed(2)}★ compared with the previous 7 days.`
        : "Not enough history yet for a week-over-week comparison.",
      themes.length > 0
        ? `Recurring words in negative feedback: ${themes.slice(0, 5).map((theme) => `${theme.term} (${theme.count})`).join(", ")}.`
        : "No recurring negative keywords detected in this period.",
    ],
  };

  return {
    range,
    reviewCount,
    avgOverall,
    parameterAverages,
    sentimentCounts,
    sentimentPercentages: {
      positive: percent(sentimentCounts.positive),
      negative: percent(sentimentCounts.negative),
      neutral: percent(sentimentCounts.neutral),
    },
    mealBreakdown,
    daily,
    weekly,
    categories,
    themes,
    alerts,
    slope,
    overallDelta,
    currentAvg,
    previousAvg,
    complaintTotal: complaintRows.length,
    openComplaints,
    resolvedComplaints: complaintRows.filter((complaint) => complaint.status === "resolved").length,
    imageCount: imageRows.length,
    images: imageRows,
    flaggedImageCount: flaggedImages.length,
    flaggedImages,
    complaintRows,
    recentReviews: reviews.slice(0, 6),
    averageConfidence: average(reviews.map((review) => review.confidence * 100)),
    summary: { generatedAt: generatedAt.toISOString(), ...summaryLines },
    hasDemoData: reviews.some((review) => review.isDemo) || complaintRows.some((complaint) => complaint.isDemo),
    studentCount: new Set(reviews.map((review) => review.studentId)).size,
  };
}

export async function listReviews(options: {
  range: DateRange;
  meal?: string;
  sentiment?: string;
  category?: string;
  studentId?: string;
  limit?: number;
  offset?: number;
}) {
  const conditions = [
    gte(foodReviews.reviewDate, options.range.from),
    lte(foodReviews.reviewDate, options.range.to),
  ];
  if (options.meal && MEALS.includes(options.meal as MealType)) {
    conditions.push(eq(foodReviews.mealType, options.meal));
  }
  if (options.sentiment && ["positive", "negative", "neutral"].includes(options.sentiment)) {
    conditions.push(eq(foodReviews.sentiment, options.sentiment));
  }
  if (options.category) conditions.push(eq(foodReviews.primaryCategory, options.category));
  if (options.studentId) conditions.push(eq(foodReviews.studentId, options.studentId));

  const where = and(...conditions);
  const limit = options.limit ?? 50;
  const offset = options.offset ?? 0;

  const [rows, totals] = await Promise.all([
    db
      .select(reviewSelection)
      .from(foodReviews)
      .innerJoin(students, eq(foodReviews.studentId, students.id))
      .where(where)
      .orderBy(desc(foodReviews.reviewDate), desc(foodReviews.createdAt))
      .limit(limit)
      .offset(offset),
    db.select({ value: count() }).from(foodReviews).where(where),
  ]);

  return { rows, total: totals[0]?.value ?? 0, limit, offset };
}

export async function listComplaints(options: { status?: string; studentId?: string; limit?: number }) {
  const conditions = [];
  if (options.status && ["open", "in_review", "resolved"].includes(options.status)) {
    conditions.push(eq(complaints.status, options.status));
  }
  if (options.studentId) conditions.push(eq(complaints.studentId, options.studentId));

  return db
    .select({
      id: complaints.id,
      studentId: complaints.studentId,
      studentName: students.name,
      roomNo: students.roomNo,
      category: complaints.category,
      description: complaints.description,
      severity: complaints.severity,
      status: complaints.status,
      adminNote: complaints.adminNote,
      reviewId: complaints.reviewId,
      createdAt: complaints.createdAt,
      isDemo: complaints.isDemo,
    })
    .from(complaints)
    .innerJoin(students, eq(complaints.studentId, students.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(complaints.createdAt))
    .limit(options.limit ?? 200);
}

export async function getComplaintById(id: string) {
  const rows = await db.select().from(complaints).where(eq(complaints.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function getStudentOverview(studentId: string) {
  const [reviews, ownComplaints] = await Promise.all([
    db
      .select({
        id: foodReviews.id,
        mealType: foodReviews.mealType,
        reviewDate: foodReviews.reviewDate,
        overall: foodReviews.overallRating,
        taste: foodReviews.tasteRating,
        freshness: foodReviews.freshnessRating,
        quantity: foodReviews.quantityRating,
        cleanliness: foodReviews.cleanlinessRating,
        comment: foodReviews.comment,
        suggestions: foodReviews.suggestions,
        sentiment: foodReviews.sentiment,
        confidence: foodReviews.sentimentConfidence,
        primaryCategory: foodReviews.primaryCategory,
        createdAt: foodReviews.createdAt,
      })
      .from(foodReviews)
      .where(eq(foodReviews.studentId, studentId))
      .orderBy(desc(foodReviews.reviewDate), desc(foodReviews.createdAt))
      .limit(60),
    db
      .select()
      .from(complaints)
      .where(eq(complaints.studentId, studentId))
      .orderBy(desc(complaints.createdAt))
      .limit(30),
  ]);

  const images = await db
    .select({
      id: foodImages.id,
      reviewId: foodImages.reviewId,
      detectedCategory: foodImages.detectedCategory,
      qualityScore: foodImages.qualityScore,
      flagged: foodImages.flagged,
      flags: foodImages.flags,
    })
    .from(foodImages)
    .where(eq(foodImages.studentId, studentId));
  const imageByReview = new Map(images.map((image) => [image.reviewId, image]));

  const today = todayISO();
  return {
    reviews: reviews.map((review) => ({ ...review, image: imageByReview.get(review.id) ?? null })),
    complaints: ownComplaints,
    totalReviews: reviews.length,
    averageGiven: average(reviews.map((review) => review.overall)),
    reviewedToday: reviews.filter((review) => review.reviewDate === today).map((review) => review.mealType),
    positiveGiven: reviews.filter((review) => review.sentiment === "positive").length,
    negativeGiven: reviews.filter((review) => review.sentiment === "negative").length,
    openComplaints: ownComplaints.filter((complaint) => complaint.status !== "resolved").length,
  };
}

export async function getPlatformStats() {
  const [reviewTotals, studentTotals, avgRating] = await Promise.all([
    db.select({ value: count() }).from(foodReviews),
    db.select({ value: count() }).from(students),
    db.select({ value: sql<number>`coalesce(avg(${foodReviews.overallRating}), 0)` }).from(foodReviews),
  ]);
  return {
    reviews: reviewTotals[0]?.value ?? 0,
    students: studentTotals[0]?.value ?? 0,
    averageRating: Math.round(Number(avgRating[0]?.value ?? 0) * 100) / 100,
  };
}

export async function getRecentAiLog(limit = 12) {
  return db
    .select({
      id: aiAnalysis.id,
      analysisType: aiAnalysis.analysisType,
      label: aiAnalysis.label,
      confidence: aiAnalysis.confidence,
      modelVersion: aiAnalysis.modelVersion,
      summary: aiAnalysis.summary,
      createdAt: aiAnalysis.createdAt,
      reviewId: aiAnalysis.reviewId,
    })
    .from(aiAnalysis)
    .orderBy(desc(aiAnalysis.createdAt))
    .limit(limit);
}

export async function getStudentReviewDetail(studentId: string, reviewId: string) {
  const rows = await db
    .select()
    .from(foodReviews)
    .where(and(eq(foodReviews.id, reviewId), eq(foodReviews.studentId, studentId)))
    .limit(1);
  const review = rows[0];
  if (!review) return null;
  const image = await db.select().from(foodImages).where(eq(foodImages.reviewId, reviewId)).limit(1);
  const analysis = await db
    .select()
    .from(aiAnalysis)
    .where(eq(aiAnalysis.reviewId, reviewId))
    .orderBy(asc(aiAnalysis.createdAt));
  return { review, image: image[0] ?? null, analysis };
}
