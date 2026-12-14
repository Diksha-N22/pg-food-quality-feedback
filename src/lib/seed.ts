import { readFile } from "node:fs/promises";
import path from "node:path";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { aiAnalysis, complaints, foodImages, foodReviews, students } from "@/db/schema";
import { ensureDefaultAdmin, hashPassword } from "@/lib/auth";
import { createReview, type UploadedImage } from "@/lib/reviews";
import { MEALS, type ComplaintCategory, type MealType } from "@/lib/validation";

/**
 * Clearly-labelled demonstration dataset.
 *
 * Every record is written through the *real* submission pipeline (NLP + CV run),
 * so the dashboard numbers are computed live from the database rather than being
 * hardcoded. All rows are marked `is_demo = true` and can be deleted by the owner
 * from the dashboard, or via `POST /api/admin/sample-data { action: "clear" }`.
 */

export const DEMO_STUDENT_PASSWORD = "Student@12345";
const DAYS = 18;

type DemoComment = {
  text: string;
  suggestions?: string;
  base: number;
  complaint?: boolean;
  category?: ComplaintCategory;
};

const COMMENTS: DemoComment[] = [
  { text: "Loved the paneer curry today, perfectly spiced and served hot.", base: 5 },
  { text: "Very happy with the food quality this week. Fresh vegetables and good quantity.", base: 5, suggestions: "Please keep the salad option daily." },
  { text: "The rajma chawal tasted homely and the staff served quickly.", base: 5 },
  { text: "Breakfast poha was tasty and light, thank you for the extra portion.", base: 4 },
  { text: "Roti was soft and the dal had proper seasoning today.", base: 4 },
  { text: "Food was served warm and on time. Salad looked fresh.", base: 4 },
  { text: "Decent lunch, the sabzi was well cooked though a bit oily.", base: 4, suggestions: "Reduce oil slightly." },
  { text: "The food was okay, nothing special. Dal was average but rice was fine.", base: 3 },
  { text: "Portions are adequate and taste is acceptable, standard mess food.", base: 3 },
  { text: "Breakfast menu was the same as yesterday, need more variety.", base: 3, complaint: true, category: "variety" },
  { text: "Dinner was served hot but the taste was basic. Could use more salt.", base: 3, suggestions: "Check seasoning before serving." },
  { text: "The curry was too salty today and the roti was slightly hard.", base: 2, complaint: true, category: "taste" },
  { text: "Waited almost thirty minutes for dinner, very slow service today.", base: 2, complaint: true, category: "timing" },
  { text: "The sabzi had no flavour at all and the quantity was too small.", base: 2, complaint: true, category: "quantity" },
  { text: "Paneer smelled stale and the curd was sour at lunch.", base: 1, complaint: true, category: "freshness" },
  { text: "Found a hair in the rice today, this is very unhygienic.", base: 1, complaint: true, category: "hygiene" },
  { text: "Food was cold when served and the plates were not clean.", base: 1, complaint: true, category: "hygiene" },
  { text: "Same menu repeated again, very boring and no variety at all.", base: 2, complaint: true, category: "variety" },
  { text: "The dal was watery and tasteless, and the serving staff was rude.", base: 1, complaint: true, category: "service" },
  { text: "Dinner is being served very late this week, students are waiting hungry.", base: 2, complaint: true, category: "timing" },
  { text: "Sambar was thin and the chutney had no taste today.", base: 2 },
  { text: "The rice was slightly dry, rest of the meal was fine.", base: 3 },
  { text: "Good quantity and the vegetables were fresh. Really enjoyed the khichdi.", base: 5 },
  { text: "Chole bhature was crispy and delicious, best meal this month.", base: 5 },
  { text: "Food arrived on time and everything was warm, staff behaved well.", base: 4 },
  { text: "The evening soup was bland but the roti was good.", base: 3 },
  { text: "There was an insect in the sambar today, please check the kitchen.", base: 1, complaint: true, category: "hygiene" },
  { text: "Stale chapati was served at breakfast, could not eat it.", base: 1, complaint: true, category: "freshness" },
  { text: "Overall an average meal with no major issues.", base: 3 },
  { text: "Loved the veg pulao, perfectly cooked and aromatic.", base: 5 },
];

const DEMO_STUDENTS = [
  { name: "Aarav Sharma", email: "student@messpulse.pg", roomNo: "B-204", phone: "9876543210" },
  { name: "Priya Nair", email: "priya@messpulse.pg", roomNo: "A-108", phone: "9822011456" },
  { name: "Rohan Verma", email: "rohan@messpulse.pg", roomNo: "C-311", phone: "9911223344" },
  { name: "Sneha Iyer", email: "sneha@messpulse.pg", roomNo: "A-205", phone: "9765432180" },
];

const DEMO_IMAGES: { file: string; meal: MealType; mime: string }[] = [
  { file: "meal-1.jpg", meal: "lunch", mime: "image/jpeg" },
  { file: "meal-2.jpg", meal: "breakfast", mime: "image/jpeg" },
  { file: "meal-3.jpg", meal: "dinner", mime: "image/jpeg" },
];

function isoDaysAgo(days: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
}

function makeRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

async function loadDemoImages(): Promise<Map<MealType, UploadedImage>> {
  const map = new Map<MealType, UploadedImage>();
  for (const image of DEMO_IMAGES) {
    try {
      const filePath = path.join(process.cwd(), "public", "demo", image.file);
      const buffer = await readFile(filePath);
      map.set(image.meal, {
        buffer,
        fileName: `demo-${image.file}`,
        mimeType: image.mime,
        size: buffer.length,
      });
    } catch {
      // Demo photos are optional — seeding continues without them.
    }
  }
  return map;
}

export async function clearDemoData() {
  const demoReviewIds = await db
    .select({ id: foodReviews.id })
    .from(foodReviews)
    .where(eq(foodReviews.isDemo, true));

  if (demoReviewIds.length > 0) {
    await db.delete(aiAnalysis).where(
      inArray(
        aiAnalysis.reviewId,
        demoReviewIds.map((row) => row.id),
      ),
    );
  }
  await db.delete(foodImages).where(eq(foodImages.isDemo, true));
  await db.delete(complaints).where(eq(complaints.isDemo, true));
  await db.delete(foodReviews).where(eq(foodReviews.isDemo, true));
  await db.delete(students).where(eq(students.isDemo, true));
  return { removedReviews: demoReviewIds.length };
}

export async function seedDemoData() {
  await ensureDefaultAdmin();
  await clearDemoData();

  const passwordHash = hashPassword(DEMO_STUDENT_PASSWORD);
  const inserted = await db
    .insert(students)
    .values(DEMO_STUDENTS.map((student) => ({ ...student, passwordHash, isDemo: true })))
    .returning({ id: students.id, email: students.email });

  const idByEmail = new Map(inserted.map((row) => [row.email, row.id]));
  const demoImages = await loadDemoImages();
  const random = makeRandom(20260214);
  const demoImageMeals = new Set<MealType>();

  let reviewCount = 0;
  let complaintCount = 0;
  let imageCount = 0;

  for (let dayOffset = DAYS; dayOffset >= 0; dayOffset -= 1) {
    const reviewDate = isoDaysAgo(dayOffset);
    // Gentle downward drift in the most recent week so trend detection has signal.
    const drift = dayOffset <= 6 ? -0.45 : 0;

    for (const meal of MEALS) {
      for (const student of DEMO_STUDENTS) {
        if (random() > 0.34) continue;
        const studentId = idByEmail.get(student.email);
        if (!studentId) continue;

        // Pick the star rating first, then a comment that plausibly matches it, so the
        // demonstration data is internally consistent (no 5★ "food was cold" pairs).
        // A fixed share of reviews deliberately reports a problem so the complaint
        // workflow is demonstrable end-to-end.
        const problemReview = random() < 0.16;
        const targetBase = problemReview
          ? 2
          : Math.max(1, Math.min(5, Math.round(3.7 + drift + (random() - 0.5) * 1.8)));
        const coherent = problemReview
          ? COMMENTS.filter((comment) => comment.complaint)
          : COMMENTS.filter((comment) => !comment.complaint && Math.abs(comment.base - targetBase) <= 1);
        const pool = coherent.length > 0 ? coherent : COMMENTS;
        const chosen = pool[Math.floor(random() * pool.length)] ?? COMMENTS[0];
        const base = problemReview
          ? Math.max(1, Math.min(2, chosen.base))
          : Math.max(1, Math.min(5, Math.round((chosen.base + targetBase) / 2)));
        const rating = (offset = 0) => Math.max(1, Math.min(5, base + offset + (random() < 0.22 ? -1 : 0)));

        const reportComplaint = Boolean(chosen.complaint) && base <= 2;
        const wantsImage =
          demoImages.size > 0 &&
          demoImages.has(meal) &&
          !demoImageMeals.has(meal) &&
          dayOffset <= 9 &&
          base >= 3 &&
          random() < 0.4;

        const image = wantsImage ? demoImages.get(meal) ?? null : null;
        if (image) demoImageMeals.add(meal);

        const result = await createReview({
          studentId,
          isDemo: true,
          image,
          input: {
            mealType: meal,
            reviewDate,
            tasteRating: rating(chosen.base >= 4 ? 0 : -1),
            freshnessRating: rating(chosen.category === "freshness" ? -2 : 0),
            quantityRating: rating(chosen.category === "quantity" ? -2 : 0),
            cleanlinessRating: rating(chosen.category === "hygiene" ? -2 : 0),
            overallRating: base,
            comment: chosen.text,
            suggestions: chosen.suggestions ?? "",
            reportComplaint,
            complaintCategory: reportComplaint ? chosen.category ?? "other" : undefined,
            complaintDescription: reportComplaint ? chosen.text : "",
          },
        });

        reviewCount += 1;
        if (result.complaintCreated) complaintCount += 1;
        if (image) imageCount += 1;
      }
    }
  }

  return {
    students: inserted.length,
    reviews: reviewCount,
    complaints: complaintCount,
    images: imageCount,
    credentials: DEMO_STUDENTS[0],
    password: DEMO_STUDENT_PASSWORD,
  };
}
