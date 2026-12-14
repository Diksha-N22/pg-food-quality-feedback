import { db } from "@/db";
import { aiAnalysis, complaints, foodImages, foodReviews } from "@/db/schema";
import { classifyComplaint, classifySentiment, type ComplaintPrediction, type SentimentPrediction } from "@/lib/ai/nlp";
import { analyzeFoodImage, type VisionAnalysis } from "@/lib/ai/vision";
import type { reviewSchema } from "@/lib/validation";
import type { z } from "zod";

export type ReviewInput = z.infer<typeof reviewSchema>;

export type UploadedImage = {
  buffer: Buffer;
  fileName: string;
  mimeType: string;
  size: number;
};

export type CreateReviewResult = {
  reviewId: string;
  sentiment: SentimentPrediction;
  complaintDetection: ComplaintPrediction | null;
  complaintCreated: boolean;
  image: (VisionAnalysis & { id: string }) | null;
};

const MAX_TEXT_LENGTH = 1500;

/**
 * Single source of truth for turning a submission into records:
 *   1. NLP sentiment + complaint-category inference (trained models)
 *   2. Computer-vision image validation / metrics / category guess
 *   3. One transaction writing review, image, complaint and every AI analysis row.
 */
export async function createReview(params: {
  studentId: string;
  input: ReviewInput;
  image?: UploadedImage | null;
  isDemo?: boolean;
}): Promise<CreateReviewResult> {
  const { studentId, input } = params;
  const analysisText = `${input.comment} ${input.suggestions ?? ""}`.trim().slice(0, MAX_TEXT_LENGTH);
  const sentiment = classifySentiment(analysisText);

  const complaintWanted = input.reportComplaint || input.complaintDescription?.trim().length;
  const detectionTarget = [input.comment, input.complaintDescription ?? ""].join(" ").slice(0, MAX_TEXT_LENGTH);
  const complaintDetection =
    input.reportComplaint || sentiment.label === "negative" ? classifyComplaint(detectionTarget) : null;

  const category = input.reportComplaint
    ? input.complaintCategory ?? complaintDetection?.label ?? "other"
    : complaintDetection?.label ?? null;

  const vision = params.image ? await analyzeFoodImage(params.image.buffer, params.image.mimeType, params.image.size) : null;

  return db.transaction(async (tx) => {
    const insertedReviews = await tx
      .insert(foodReviews)
      .values({
        studentId,
        mealType: input.mealType,
        reviewDate: input.reviewDate,
        tasteRating: input.tasteRating,
        freshnessRating: input.freshnessRating,
        quantityRating: input.quantityRating,
        cleanlinessRating: input.cleanlinessRating,
        overallRating: input.overallRating,
        comment: input.comment,
        suggestions: input.suggestions?.trim() || null,
        sentiment: sentiment.label,
        sentimentConfidence: sentiment.confidence,
        primaryCategory: category,
        complaintFlagged: Boolean(complaintWanted) || sentiment.label === "negative",
        aiModelVersion: sentiment.modelVersion,
        isDemo: params.isDemo ?? false,
      })
      .returning({ id: foodReviews.id });
    const reviewId = insertedReviews[0].id;

    await tx.insert(aiAnalysis).values({
      reviewId,
      analysisType: "sentiment",
      label: sentiment.label,
      confidence: sentiment.confidence,
      scores: sentiment.scores,
      modelVersion: sentiment.modelVersion,
      summary: sentiment.summary,
    });

    if (complaintDetection) {
      await tx.insert(aiAnalysis).values({
        reviewId,
        analysisType: "complaint_category",
        label: complaintDetection.label,
        confidence: complaintDetection.confidence,
        scores: complaintDetection.scores,
        modelVersion: complaintDetection.modelVersion,
        summary: complaintDetection.summary,
      });
    }

    let imageId: string | null = null;
    if (vision) {
      const insertedImages = await tx
        .insert(foodImages)
        .values({
          reviewId,
          studentId,
          fileName: params.image!.fileName.slice(0, 160),
          mimeType: vision.mimeType,
          sizeBytes: vision.sizeBytes,
          width: vision.width,
          height: vision.height,
          imageData: vision.storedImageBase64,
          thumbnailData: vision.thumbnailBase64,
          brightness: vision.brightness,
          sharpness: vision.sharpness,
          colorfulness: vision.colorfulness,
          dominantColors: vision.dominantColors,
          detectedCategory: vision.detectedCategory,
          categoryConfidence: vision.categoryConfidence,
          qualityScore: vision.qualityScore,
          flagged: vision.flagged,
          flags: vision.flags,
          visionModelVersion: vision.modelVersion,
          isDemo: params.isDemo ?? false,
        })
        .returning({ id: foodImages.id });
      imageId = insertedImages[0].id;

      await tx.insert(aiAnalysis).values([
        {
          reviewId,
          imageId,
          analysisType: "image_quality",
          label: vision.flagged ? "needs_manual_review" : "acceptable",
          confidence: vision.qualityScore / 100,
          scores: {
            brightness: vision.brightness,
            sharpness: vision.sharpness,
            colorfulness: vision.colorfulness,
            qualityScore: vision.qualityScore,
          },
          modelVersion: vision.modelVersion,
          summary: vision.summary,
        },
        {
          reviewId,
          imageId,
          analysisType: "image_category",
          label: vision.detectedCategory,
          confidence: vision.categoryConfidence,
          scores: vision.categoryScores,
          modelVersion: vision.modelVersion,
          summary: `Colour/texture nearest-centroid suggestion: ${vision.detectedCategory} (experimental, not a validated classifier).`,
        },
      ]);
    }

    let complaintCreated = false;
    if (complaintWanted) {
      const insertedComplaints = await tx
        .insert(complaints)
        .values({
          studentId,
          reviewId,
          category: category ?? complaintDetection?.label ?? "other",
          description:
            input.complaintDescription?.trim() ||
            `${input.comment}${input.suggestions ? ` — Suggestion: ${input.suggestions}` : ""}`,
          severity: complaintDetection?.severity ?? "medium",
          status: "open",
          isDemo: params.isDemo ?? false,
        })
        .returning({ id: complaints.id });
      complaintCreated = true;

      if (complaintDetection) {
        await tx.insert(aiAnalysis).values({
          reviewId,
          complaintId: insertedComplaints[0].id,
          analysisType: "complaint_triage",
          label: complaintDetection.label,
          confidence: complaintDetection.confidence,
          scores: complaintDetection.scores,
          modelVersion: complaintDetection.modelVersion,
          summary: complaintDetection.summary,
        });
      }
    }

    return {
      reviewId,
      sentiment,
      complaintDetection,
      complaintCreated,
      image: vision ? { ...vision, id: imageId! } : null,
    };
  });
}
