import { getCurrentUser } from "@/lib/auth";
import { listReviews, resolveRange } from "@/lib/analytics";
import { createReview } from "@/lib/reviews";
import { ImageValidationError } from "@/lib/ai/vision";
import {
  MAX_IMAGE_BYTES,
  ALLOWED_IMAGE_MIME,
  errorMessage,
  reviewSchema,
  todayISO,
} from "@/lib/validation";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Please sign in to submit a review." }, { status: 401 });
  if (user.role !== "student") {
    return Response.json({ error: "Only student accounts can submit reviews." }, { status: 403 });
  }

  try {
    const form = await request.formData();
    const imageEntry = form.get("image");
    let image: { buffer: Buffer; fileName: string; mimeType: string; size: number } | null = null;

    if (imageEntry instanceof File && imageEntry.size > 0) {
      if (imageEntry.size > MAX_IMAGE_BYTES) {
        return Response.json(
          { error: `Image is too large. Maximum allowed size is ${MAX_IMAGE_BYTES / (1024 * 1024)} MB.` },
          { status: 413 },
        );
      }
      if (!ALLOWED_IMAGE_MIME.includes(imageEntry.type as (typeof ALLOWED_IMAGE_MIME)[number])) {
        return Response.json({ error: "Only JPG, JPEG, PNG and WEBP photographs are accepted." }, { status: 415 });
      }
      image = {
        buffer: Buffer.from(await imageEntry.arrayBuffer()),
        fileName: imageEntry.name || "food-photo.jpg",
        mimeType: imageEntry.type,
        size: imageEntry.size,
      };
    }

    const complaintCategory = String(form.get("complaintCategory") ?? "").trim();
    const parsed = reviewSchema.safeParse({
      mealType: String(form.get("mealType") ?? ""),
      reviewDate: String(form.get("reviewDate") ?? todayISO()),
      tasteRating: form.get("tasteRating"),
      freshnessRating: form.get("freshnessRating"),
      quantityRating: form.get("quantityRating"),
      cleanlinessRating: form.get("cleanlinessRating"),
      overallRating: form.get("overallRating"),
      comment: String(form.get("comment") ?? ""),
      suggestions: String(form.get("suggestions") ?? ""),
      reportComplaint: String(form.get("reportComplaint") ?? "false") === "true",
      complaintCategory: complaintCategory === "" ? undefined : complaintCategory,
      complaintDescription: String(form.get("complaintDescription") ?? ""),
    });

    if (!parsed.success) {
      return Response.json({ error: errorMessage(parsed.error) }, { status: 400 });
    }

    if (parsed.data.reviewDate > todayISO()) {
      return Response.json({ error: "Review date cannot be in the future." }, { status: 400 });
    }

    const result = await createReview({ studentId: user.student.id, input: parsed.data, image });

    return Response.json(
      {
        ok: true,
        reviewId: result.reviewId,
        sentiment: {
          label: result.sentiment.label,
          confidence: result.sentiment.confidence,
          scores: result.sentiment.scores,
          summary: result.sentiment.summary,
          modelVersion: result.sentiment.modelVersion,
        },
        complaint: result.complaintDetection
          ? {
              category: result.complaintDetection.label,
              confidence: result.complaintDetection.confidence,
              severity: result.complaintDetection.severity,
              summary: result.complaintDetection.summary,
            }
          : null,
        complaintCreated: result.complaintCreated,
        image: result.image
          ? {
              id: result.image.id,
              width: result.image.width,
              height: result.image.height,
              brightness: result.image.brightness,
              sharpness: result.image.sharpness,
              colorfulness: result.image.colorfulness,
              qualityScore: result.image.qualityScore,
              detectedCategory: result.image.detectedCategory,
              categoryConfidence: result.image.categoryConfidence,
              flags: result.image.flags,
              flagged: result.image.flagged,
              dominantColors: result.image.dominantColors,
              summary: result.image.summary,
            }
          : null,
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof ImageValidationError) {
      return Response.json({ error: error.message }, { status: 400 });
    }
    return Response.json({ error: errorMessage(error) }, { status: 500 });
  }
}

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Authentication required." }, { status: 401 });

  const url = new URL(request.url);
  const range = resolveRange(url.searchParams.get("from") ?? undefined, url.searchParams.get("to") ?? undefined);
  const page = Math.max(1, Number(url.searchParams.get("page") ?? "1") || 1);

  const result = await listReviews({
    range,
    meal: url.searchParams.get("meal") ?? undefined,
    sentiment: url.searchParams.get("sentiment") ?? undefined,
    category: url.searchParams.get("category") ?? undefined,
    studentId: user.role === "student" ? user.student.id : url.searchParams.get("studentId") ?? undefined,
    limit: 25,
    offset: (page - 1) * 25,
  });

  return Response.json({
    total: result.total,
    page,
    rows: result.rows.map((row) => ({
      id: row.id,
      studentName: row.studentName,
      mealType: row.mealType,
      reviewDate: row.reviewDate,
      ratings: {
        taste: row.taste,
        freshness: row.freshness,
        quantity: row.quantity,
        cleanliness: row.cleanliness,
        overall: row.overall,
      },
      comment: row.comment,
      sentiment: row.sentiment,
      sentimentConfidence: row.confidence,
      category: row.primaryCategory,
    })),
  });
}
