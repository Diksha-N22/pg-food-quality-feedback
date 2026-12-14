import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  real,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * AI-Based PG Food Quality Checker — relational schema (PostgreSQL / Drizzle ORM).
 *
 * students 1─* foodReviews 1─* foodImages
 * students 1─* complaints
 * foodReviews 1─* aiAnalysis
 * sessions ── links a browser session to either a student or an admin
 */

export const students = pgTable(
  "students",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    roomNo: text("room_no"),
    phone: text("phone"),
    /** password | google | gmail_quick — how the account was created / is authenticated. */
    authProvider: text("auth_provider").notNull().default("password"),
    isDemo: boolean("is_demo").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("students_email_idx").on(table.email)],
);

export const admins = pgTable("admins", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull().default("owner"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable(
  "sessions",
  {
    // sha256 of the opaque cookie token — the raw token is never stored.
    id: text("id").primaryKey(),
    userId: uuid("user_id").notNull(),
    role: text("role").notNull(), // 'student' | 'admin'
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("sessions_user_idx").on(table.userId)],
);

export const foodReviews = pgTable(
  "food_reviews",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    mealType: text("meal_type").notNull(), // breakfast | lunch | dinner
    reviewDate: date("review_date", { mode: "string" }).notNull(),
    tasteRating: integer("taste_rating").notNull(),
    freshnessRating: integer("freshness_rating").notNull(),
    quantityRating: integer("quantity_rating").notNull(),
    cleanlinessRating: integer("cleanliness_rating").notNull(),
    overallRating: integer("overall_rating").notNull(),
    comment: text("comment").notNull(),
    suggestions: text("suggestions"),
    // Denormalised AI outputs (full score vectors live in ai_analysis).
    sentiment: text("sentiment").notNull(), // positive | negative | neutral
    sentimentConfidence: real("sentiment_confidence").notNull().default(0),
    primaryCategory: text("primary_category"), // complaint taxonomy label
    complaintFlagged: boolean("complaint_flagged").notNull().default(false),
    aiModelVersion: text("ai_model_version").notNull(),
    isDemo: boolean("is_demo").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("reviews_student_idx").on(table.studentId),
    index("reviews_date_idx").on(table.reviewDate),
    index("reviews_meal_idx").on(table.mealType),
    index("reviews_sentiment_idx").on(table.sentiment),
  ],
);

export const foodImages = pgTable(
  "food_images",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    reviewId: uuid("review_id")
      .notNull()
      .references(() => foodReviews.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    fileName: text("file_name").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    imageData: text("image_data").notNull(), // base64, served only through an authorised API route
    thumbnailData: text("thumbnail_data").notNull(),
    brightness: real("brightness").notNull(),
    sharpness: real("sharpness").notNull(),
    colorfulness: real("colorfulness").notNull(),
    dominantColors: jsonb("dominant_colors").$type<string[]>().notNull().default([]),
    detectedCategory: text("detected_category").notNull(),
    categoryConfidence: real("category_confidence").notNull(),
    qualityScore: integer("quality_score").notNull(),
    flagged: boolean("flagged").notNull().default(false),
    flags: jsonb("flags").$type<string[]>().notNull().default([]),
    visionModelVersion: text("vision_model_version").notNull(),
    isDemo: boolean("is_demo").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("images_review_idx").on(table.reviewId)],
);

export const complaints = pgTable(
  "complaints",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    reviewId: uuid("review_id").references(() => foodReviews.id, { onDelete: "set null" }),
    category: text("category").notNull(),
    description: text("description").notNull(),
    severity: text("severity").notNull().default("medium"), // low | medium | high
    status: text("status").notNull().default("open"), // open | in_review | resolved
    adminNote: text("admin_note"),
    isDemo: boolean("is_demo").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("complaints_student_idx").on(table.studentId),
    index("complaints_status_idx").on(table.status),
    index("complaints_category_idx").on(table.category),
  ],
);

export const aiAnalysis = pgTable(
  "ai_analysis",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    reviewId: uuid("review_id").references(() => foodReviews.id, { onDelete: "cascade" }),
    imageId: uuid("image_id").references(() => foodImages.id, { onDelete: "cascade" }),
    complaintId: uuid("complaint_id"),
    analysisType: text("analysis_type").notNull(), // sentiment | complaint_category | image_quality | image_category
    label: text("label").notNull(),
    confidence: real("confidence").notNull(),
    scores: jsonb("scores").$type<Record<string, number>>().notNull().default({}),
    modelVersion: text("model_version").notNull(),
    summary: text("summary").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("ai_review_idx").on(table.reviewId),
    index("ai_type_idx").on(table.analysisType),
  ],
);

export type Student = typeof students.$inferSelect;
export type Admin = typeof admins.$inferSelect;
export type FoodReview = typeof foodReviews.$inferSelect;
export type FoodImage = typeof foodImages.$inferSelect;
export type Complaint = typeof complaints.$inferSelect;
export type AiAnalysis = typeof aiAnalysis.$inferSelect;
