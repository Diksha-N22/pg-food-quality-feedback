import { z } from "zod";

export const MAX_IMAGE_BYTES = 6 * 1024 * 1024; // 6 MB
export const ALLOWED_IMAGE_MIME = ["image/jpeg", "image/jpg", "image/png", "image/webp"] as const;
export const MEALS = ["breakfast", "lunch", "dinner"] as const;
export type MealType = (typeof MEALS)[number];

export const MEAL_LABELS: Record<MealType, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
};

export const SENTIMENTS = ["positive", "negative", "neutral"] as const;
export type Sentiment = (typeof SENTIMENTS)[number];

export const COMPLAINT_CATEGORIES = [
  "taste",
  "freshness",
  "quantity",
  "hygiene",
  "service",
  "timing",
  "variety",
  "other",
] as const;
export type ComplaintCategory = (typeof COMPLAINT_CATEGORIES)[number];

export const CATEGORY_LABELS: Record<ComplaintCategory, string> = {
  taste: "Taste & seasoning",
  freshness: "Freshness & spoilage",
  quantity: "Portion / quantity",
  hygiene: "Hygiene & cleanliness",
  service: "Staff & service",
  timing: "Meal timing",
  variety: "Menu variety",
  other: "Other",
};

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Please enter your full name")
    .max(60, "Name is too long"),
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(100, "Password is too long")
    .regex(/[A-Za-z]/, "Password must contain a letter")
    .regex(/[0-9]/, "Password must contain a number"),
  roomNo: z.string().trim().max(20).optional().or(z.literal("")),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{0,15}$/, "Enter a valid phone number")
    .optional()
    .or(z.literal("")),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
  role: z.enum(["student", "admin"]).default("student"),
});

export const ratingField = z.coerce
  .number()
  .int("Ratings must be whole stars")
  .min(1, "Rating must be at least 1")
  .max(5, "Rating must be at most 5");

export const reviewSchema = z.object({
  mealType: z.enum(MEALS),
  reviewDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid review date"),
  tasteRating: ratingField,
  freshnessRating: ratingField,
  quantityRating: ratingField,
  cleanlinessRating: ratingField,
  overallRating: ratingField,
  comment: z
    .string()
    .trim()
    .min(8, "Please write at least 8 characters so the AI can analyse your feedback")
    .max(1200, "Feedback is too long (1200 characters max)"),
  suggestions: z.string().trim().max(600, "Suggestions are too long").optional().or(z.literal("")),
  reportComplaint: z.boolean().default(false),
  complaintCategory: z.enum(COMPLAINT_CATEGORIES).optional(),
  complaintDescription: z.string().trim().max(800).optional().or(z.literal("")),
});

export const complaintSchema = z.object({
  category: z.enum(COMPLAINT_CATEGORIES),
  description: z
    .string()
    .trim()
    .min(12, "Describe the problem in at least 12 characters")
    .max(800, "Description is too long"),
  severity: z.enum(["low", "medium", "high"]).default("medium"),
  reviewId: z.string().uuid().optional(),
});

export const complaintUpdateSchema = z.object({
  status: z.enum(["open", "in_review", "resolved"]),
  adminNote: z.string().trim().max(500).optional().or(z.literal("")),
});

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function daysAgoISO(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

export function formatDate(value: string | Date): string {
  const date = typeof value === "string" ? new Date(`${value.slice(0, 10)}T00:00:00Z`) : value;
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function formatDateTime(value: Date | string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

export function errorMessage(error: unknown): string {
  if (error instanceof z.ZodError) {
    return error.issues[0]?.message ?? "Please check the submitted values";
  }
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
}
