"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { Badge, Meter } from "@/components/ui";

const MEALS = ["breakfast", "lunch", "dinner"] as const;
type Meal = (typeof MEALS)[number];
const MEAL_META: Record<Meal, { label: string; emoji: string; window: string }> = {
  breakfast: { label: "Breakfast", emoji: "🌅", window: "7:00 – 9:30 AM" },
  lunch: { label: "Lunch", emoji: "☀️", window: "12:30 – 2:30 PM" },
  dinner: { label: "Dinner", emoji: "🌙", window: "8:00 – 10:00 PM" },
};

const PARAMETERS = [
  { key: "taste", label: "Taste", hint: "Flavour, seasoning, spice balance" },
  { key: "freshness", label: "Freshness", hint: "Appearance and perceived freshness of serving" },
  { key: "quantity", label: "Food quantity", hint: "Portion size for one student" },
  { key: "cleanliness", label: "Cleanliness", hint: "Plate, serving area and utensils" },
  { key: "overall", label: "Overall quality", hint: "Your overall verdict for this meal" },
] as const;

type ParameterKey = (typeof PARAMETERS)[number]["key"];
type Ratings = Record<ParameterKey, number>;

const CATEGORY_OPTIONS = [
  ["taste", "Taste / seasoning"],
  ["freshness", "Freshness / spoilage"],
  ["quantity", "Portion / quantity"],
  ["hygiene", "Hygiene / cleanliness"],
  ["service", "Staff / service"],
  ["timing", "Meal timing"],
  ["variety", "Menu variety"],
  ["other", "Something else"],
] as const;

const MAX_IMAGE_MB = 6;

type SubmitResult = {
  reviewId: string;
  sentiment: { label: string; confidence: number; scores: Record<string, number>; summary: string; modelVersion: string };
  complaint: { category: string; confidence: number; severity: string; summary: string } | null;
  complaintCreated: boolean;
  image: {
    id: string;
    width: number;
    height: number;
    brightness: number;
    sharpness: number;
    colorfulness: number;
    qualityScore: number;
    detectedCategory: string;
    categoryConfidence: number;
    flags: string[];
    flagged: boolean;
    dominantColors: string[];
    summary: string;
  } | null;
};

function StarInput({
  label,
  value,
  onChange,
  big = false,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  big?: boolean;
}) {
  return (
    <div className="flex items-center gap-1" role="radiogroup" aria-label={label}>
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          role="radio"
          aria-checked={value === star}
          aria-label={`${label}: ${star} star${star > 1 ? "s" : ""}`}
          onClick={() => onChange(star)}
          className="focus-ring rounded-md p-0.5 transition hover:scale-110"
        >
          <svg
            viewBox="0 0 24 24"
            className={`${big ? "h-8 w-8" : "h-6 w-6"} ${star <= value ? "text-amber-400" : "text-slate-200"}`}
            fill="currentColor"
          >
            <path d="m12 2.8 2.9 6 6.6.9-4.8 4.7 1.2 6.6-5.9-3.2-5.9 3.2 1.2-6.6L2.5 9.7l6.6-.9Z" />
          </svg>
        </button>
      ))}
      <span className="ml-2 text-xs font-semibold text-navy-500">{value > 0 ? `${value}/5` : "Tap to rate"}</span>
    </div>
  );
}

export function ReviewForm({ studentName, roomNo }: { studentName: string; roomNo?: string | null }) {
  const getCurrentMeal = (): Meal => {
    const hour = new Date().getHours();
    if (hour < 11) return "breakfast";
    if (hour < 17) return "lunch";
    return "dinner";
  };
  const [mealType, setMealType] = useState<Meal>(getCurrentMeal);
  const [reviewDate, setReviewDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [ratings, setRatings] = useState<Ratings>({ taste: 0, freshness: 0, quantity: 0, cleanliness: 0, overall: 0 });
  const [comment, setComment] = useState("");
  const [suggestions, setSuggestions] = useState("");
  const [reportComplaint, setReportComplaint] = useState(false);
  const [complaintCategory, setComplaintCategory] = useState<string>("taste");
  const [complaintDescription, setComplaintDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SubmitResult | null>(null);
  const cameraRef = useRef<HTMLInputElement | null>(null);
  const galleryRef = useRef<HTMLInputElement | null>(null);
  const resultRef = useRef<HTMLDivElement | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  const total = MEALS.length;

  function chooseFile(selected: File | null) {
    setFileError(null);
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setFile(null);
    setPreviewUrl(null);
    if (!selected) {
      return;
    }
    if (!["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(selected.type)) {
      setFileError("Only JPG, JPEG, PNG or WEBP images are accepted.");
      return;
    }
    if (selected.size > MAX_IMAGE_MB * 1024 * 1024) {
      setFileError(`Image must be smaller than ${MAX_IMAGE_MB} MB.`);
      return;
    }
    const previewUrl = URL.createObjectURL(selected);
    previewUrlRef.current = previewUrl;
    setFile(selected);
    setPreviewUrl(previewUrl);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    if (Object.values(ratings).some((value) => value < 1)) {
      setError("Please rate taste, freshness, quantity, cleanliness and overall quality.");
      return;
    }
    if (comment.trim().length < 8) {
      setError("Please write at least 8 characters of feedback so the AI model can analyse it.");
      return;
    }
    if (reportComplaint && complaintDescription.trim().length < 0) {
      setError("Please describe the problem.");
      return;
    }

    setLoading(true);
    try {
      const form = new FormData();
      form.set("mealType", mealType);
      form.set("reviewDate", reviewDate);
      form.set("tasteRating", String(ratings.taste));
      form.set("freshnessRating", String(ratings.freshness));
      form.set("quantityRating", String(ratings.quantity));
      form.set("cleanlinessRating", String(ratings.cleanliness));
      form.set("overallRating", String(ratings.overall));
      form.set("comment", comment.trim());
      form.set("suggestions", suggestions.trim());
      form.set("reportComplaint", String(reportComplaint));
      if (reportComplaint) {
        form.set("complaintCategory", complaintCategory);
        form.set("complaintDescription", complaintDescription.trim());
      }
      if (file) form.set("image", file);

      const response = await fetch("/api/reviews", { method: "POST", body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Unable to submit your review.");
      setResult(data as SubmitResult);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (submissionError) {
      setError(submissionError instanceof Error ? submissionError.message : "Unable to submit your review.");
    } finally {
      setLoading(false);
    }
  }

  function reset() {
    setResult(null);
    setRatings({ taste: 0, freshness: 0, quantity: 0, cleanliness: 0, overall: 0 });
    setComment("");
    setSuggestions("");
    setReportComplaint(false);
    setComplaintDescription("");
    setFile(null);
    setError(null);
    if (cameraRef.current) cameraRef.current.value = "";
    if (galleryRef.current) galleryRef.current.value = "";
  }

  if (result) {
    const sentimentTone =
      result.sentiment.label === "positive"
        ? "bg-brand-50 text-brand-800 ring-brand-200"
        : result.sentiment.label === "negative"
          ? "bg-rose-50 text-rose-800 ring-rose-200"
          : "bg-amber-50 text-amber-800 ring-amber-200";
    return (
      <div ref={resultRef} className="animate-rise space-y-4">
        <div className="card overflow-hidden">
          <div className="bg-gradient-to-r from-brand-700 to-brand-500 px-6 py-6 text-white">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-white/15">
              <Icon name="check" className="h-5 w-5" />
            </span>
            <h2 className="mt-3 text-lg font-bold">Review submitted successfully</h2>
            <p className="mt-1 text-xs text-brand-50/90">
              Saved to the PG database and analysed by the on-device AI pipeline. Reference #{result.reviewId.slice(0, 8)}.
            </p>
          </div>
          <div className="grid gap-5 p-6 md:grid-cols-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-navy-400">NLP sentiment analysis</p>
              <div className="mt-2 flex items-center gap-2">
                <span className={`rounded-full px-3 py-1 text-sm font-bold capitalize ring-1 ${sentimentTone}`}>
                  {result.sentiment.label}
                </span>
                <span className="text-xs text-navy-400">{Math.round(result.sentiment.confidence * 100)}% confidence</span>
              </div>
              <div className="mt-3 space-y-1.5">
                {Object.entries(result.sentiment.scores)
                  .sort((a, b) => b[1] - a[1])
                  .map(([label, score]) => (
                    <div key={label}>
                      <div className="flex justify-between text-[11px] text-navy-500">
                        <span className="capitalize">{label}</span>
                        <span>{(score * 100).toFixed(1)}%</span>
                      </div>
                      <Meter value={score * 100} tone={label === "negative" ? "red" : label === "neutral" ? "amber" : "brand"} />
                    </div>
                  ))}
              </div>
              <p className="mt-2 text-[10px] leading-relaxed text-navy-400">{result.sentiment.summary}</p>
              {result.complaint ? (
                <p className="mt-2 text-[11px] text-navy-500">
                  Detected issue: <span className="font-semibold capitalize">{result.complaint.category}</span> ·{" "}
                  {Math.round(result.complaint.confidence * 100)}% confidence
                  {result.complaintCreated ? " · a complaint was opened for the owner." : ""}
                </p>
              ) : null}
            </div>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-navy-400">Image quality check</p>
              {result.image ? (
                <div className="mt-2 space-y-2">
                  <div className="overflow-hidden rounded-xl border border-navy-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/api/images/${result.image.id}`}
                      alt="Uploaded meal photograph"
                      className="h-32 w-full object-cover"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px] text-navy-500">
                    <p>Quality score: <span className="font-semibold text-navy-800">{result.image.qualityScore}/100</span></p>
                    <p>Brightness: <span className="font-semibold text-navy-800">{result.image.brightness}</span></p>
                    <p>Sharpness: <span className="font-semibold text-navy-800">{result.image.sharpness}</span></p>
                    <p>Category guess: <span className="font-semibold capitalize text-navy-800">{result.image.detectedCategory.replaceAll("_", " ")}</span></p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge tone={result.image.flagged ? "amber" : "brand"}>
                      {result.image.flagged ? "Flagged for inspection" : "No technical flags"}
                    </Badge>
                    {result.image.flags.map((flag) => (
                      <Badge key={flag} tone="slate">{flag.replaceAll("_", " ")}</Badge>
                    ))}
                  </div>
                  <p className="text-[10px] leading-relaxed text-navy-400">
                    Technical quality only — this check cannot confirm freshness, contamination or food safety.
                  </p>
                </div>
              ) : (
                <p className="mt-2 rounded-xl border border-dashed border-navy-200 bg-navy-50/50 p-3 text-xs text-navy-400">
                  No photograph was attached. Uploading one lets the owner review presentation and image quality.
                </p>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2 border-t border-navy-100 bg-navy-50/40 px-6 py-4">
            <Link
              href="/student/reviews"
              className="focus-ring rounded-xl bg-navy-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-navy-800"
            >
              View my reviews
            </Link>
            <button
              type="button"
              onClick={reset}
              className="focus-ring rounded-xl border border-navy-200 bg-white px-4 py-2.5 text-xs font-semibold text-navy-700 hover:border-brand-300"
            >
              Submit another review
            </button>
            <Link
              href="/student"
              className="focus-ring rounded-xl px-4 py-2.5 text-xs font-semibold text-navy-500 hover:text-navy-800"
            >
              Back to overview
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-bold text-navy-900">Rate your meal</p>
            <p className="text-[11px] text-navy-400">Signed in as {studentName}{roomNo ? ` · Room ${roomNo}` : ""}</p>
          </div>
          <label className="flex items-center gap-2 text-[11px] font-semibold text-navy-500">
            Meal date
            <input
              type="date"
              value={reviewDate}
              max={new Date().toISOString().slice(0, 10)}
              onChange={(event) => setReviewDate(event.target.value)}
              className="focus-ring rounded-lg border border-navy-200 px-2 py-1.5 text-xs text-navy-700"
            />
          </label>
        </div>

        <div className="mt-4 grid gap-2 sm:grid-cols-3">
          {MEALS.map((meal) => {
            const active = mealType === meal;
            return (
              <button
                key={meal}
                type="button"
                onClick={() => setMealType(meal)}
                className={`focus-ring rounded-xl border p-3 text-left transition ${
                  active
                    ? "border-brand-500 bg-brand-50/70 ring-1 ring-brand-500/20"
                    : "border-navy-100 bg-white hover:border-navy-200"
                }`}
              >
                <span className="text-base">{MEAL_META[meal].emoji}</span>
                <span className={`mt-1 block text-sm font-semibold ${active ? "text-brand-800" : "text-navy-800"}`}>
                  {MEAL_META[meal].label}
                </span>
                <span className="block text-[10px] text-navy-400">{MEAL_META[meal].window}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="card p-5">
        <p className="text-sm font-bold text-navy-900">Overall rating</p>
        <div className="mt-2">
          <StarInput label="Overall quality" big value={ratings.overall} onChange={(value) => setRatings({ ...ratings, overall: value })} />
        </div>

        <div className="mt-5 divide-y divide-navy-100">
          {PARAMETERS.filter((parameter) => parameter.key !== "overall").map((parameter) => (
            <div key={parameter.key} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div>
                <p className="text-xs font-semibold text-navy-800">{parameter.label}</p>
                <p className="text-[10px] text-navy-400">{parameter.hint}</p>
              </div>
              <StarInput
                label={parameter.label}
                value={ratings[parameter.key]}
                onChange={(value) => setRatings({ ...ratings, [parameter.key]: value })}
              />
            </div>
          ))}
        </div>
      </div>

      <div className="card p-5">
        <label htmlFor="comment" className="text-sm font-bold text-navy-900">
          Your feedback
        </label>
        <p className="mb-2 text-[11px] text-navy-400">
          Write naturally — the trained sentiment model analyses the wording, not just the stars.
        </p>
        <textarea
          id="comment"
          required
          minLength={8}
          maxLength={1200}
          rows={4}
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          placeholder="The dal was well seasoned but the roti was served cold…"
          className="focus-ring w-full resize-y rounded-xl border border-navy-200 px-3.5 py-2.5 text-sm text-navy-900 placeholder:text-navy-300 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
        />
        <div className="mt-1 flex justify-between text-[10px] text-navy-400">
          <span>Minimum 8 characters</span>
          <span>{comment.length}/1200</span>
        </div>

        <label htmlFor="suggestions" className="mt-4 block text-xs font-semibold text-navy-700">
          Suggestions for the kitchen <span className="font-normal text-navy-300">(optional)</span>
        </label>
        <input
          id="suggestions"
          value={suggestions}
          maxLength={600}
          onChange={(event) => setSuggestions(event.target.value)}
          placeholder="Add a fruit option at breakfast"
          className="focus-ring mt-1 w-full rounded-xl border border-navy-200 px-3.5 py-2.5 text-sm text-navy-900 placeholder:text-navy-300"
        />
      </div>

      <div className="card p-5">
        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            checked={reportComplaint}
            onChange={(event) => setReportComplaint(event.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-navy-300 text-brand-600 focus:ring-brand-500"
          />
          <span>
            <span className="block text-sm font-semibold text-navy-900">Report a food-quality problem</span>
            <span className="block text-[11px] text-navy-400">
              Opens a complaint for the PG owner. The complaint-category model will also suggest a category for triage.
            </span>
          </span>
        </label>

        {reportComplaint ? (
          <div className="mt-4 grid gap-3 rounded-xl border border-amber-200 bg-amber-50/60 p-3 sm:grid-cols-2">
            <div>
              <label htmlFor="category" className="mb-1 block text-[11px] font-semibold text-navy-700">
                Problem category
              </label>
              <select
                id="category"
                value={complaintCategory}
                onChange={(event) => setComplaintCategory(event.target.value)}
                className="focus-ring w-full rounded-lg border border-navy-200 bg-white px-3 py-2 text-xs text-navy-800"
              >
                {CATEGORY_OPTIONS.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="severity-hint" className="mb-1 block text-[11px] font-semibold text-navy-700">
                Severity
              </label>
              <p id="severity-hint" className="rounded-lg border border-navy-200 bg-white px-3 py-2 text-[11px] text-navy-500">
                Scored automatically from your description by the triage model.
              </p>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="complaint" className="mb-1 block text-[11px] font-semibold text-navy-700">
                Describe the problem
              </label>
              <textarea
                id="complaint"
                rows={2}
                maxLength={800}
                value={complaintDescription}
                onChange={(event) => setComplaintDescription(event.target.value)}
                placeholder="There was a hair in the rice served at lunch."
                className="focus-ring w-full rounded-lg border border-navy-200 px-3 py-2 text-xs text-navy-800"
              />
            </div>
          </div>
        ) : null}
      </div>

      <div className="card p-5">
        <p className="text-sm font-bold text-navy-900">Food photograph <span className="font-normal text-navy-300">(optional)</span></p>
        <p className="text-[11px] text-navy-400">
          JPG, JPEG, PNG or WEBP · max {MAX_IMAGE_MB} MB. Photos are re-encoded, stripped of metadata and visible only to you
          and the PG owner.
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <label className="focus-ring group flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-navy-200 bg-navy-50/40 px-4 py-5 text-center transition hover:border-brand-400 hover:bg-brand-50/40">
            <Icon name="camera" className="h-5 w-5 text-brand-600" />
            <span className="text-xs font-semibold text-navy-700">Take a photo</span>
            <span className="text-[10px] text-navy-400">Opens your camera on a phone</span>
            <input
              ref={cameraRef}
              type="file"
              accept="image/jpeg,image/jpg,image/png,image/webp"
              capture="environment"
              className="sr-only"
              onChange={(event) => chooseFile(event.target.files?.[0] ?? null)}
            />
          </label>
          <label className="focus-ring group flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-navy-200 bg-navy-50/40 px-4 py-5 text-center transition hover:border-brand-400 hover:bg-brand-50/40">
            <Icon name="image" className="h-5 w-5 text-brand-600" />
            <span className="text-xs font-semibold text-navy-700">Choose from gallery</span>
            <span className="text-[10px] text-navy-400">Or pick an existing photo / file</span>
            <input
              ref={galleryRef}
              type="file"
              accept="image/jpeg,image/jpg,image/png,image/webp"
              className="sr-only"
              onChange={(event) => chooseFile(event.target.files?.[0] ?? null)}
            />
          </label>
        </div>
        {previewUrl ? (
          <div className="relative mt-2 overflow-hidden rounded-xl border border-navy-100 sm:max-w-xs">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={previewUrl} alt="Selected meal" className="h-32 w-full object-cover" />
            <button
              type="button"
              onClick={() => chooseFile(null)}
              className="absolute right-1.5 top-1.5 rounded-full bg-navy-900/80 p-1 text-white"
              aria-label="Remove photo"
            >
              <Icon name="close" className="h-3.5 w-3.5" />
            </button>
            <p className="bg-white px-2 py-1 text-[10px] text-navy-500">
              {file?.name} · {(file ? file.size / 1024 : 0).toFixed(0)} KB
            </p>
          </div>
        ) : null}
        <p className="mt-2 text-[10px] leading-relaxed text-navy-400">
          Tip: tap <span className="font-semibold text-navy-600">Take a photo</span>, allow camera access, and photograph
          the plate from above in good light. On a laptop this opens your file picker instead.
        </p>
        {fileError ? <p className="mt-2 text-[11px] font-medium text-rose-600">{fileError}</p> : null}
      </div>

      {error ? (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">{error}</p>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[10px] leading-relaxed text-navy-400">
          <span className="font-semibold text-navy-600">AI transparency:</span> sentiment is predicted by a Naive Bayes
          model trained on labelled PG-food feedback; image checks are technical quality metrics only. Neither proves food
          safety.
        </p>
        <button
          type="submit"
          disabled={loading}
          className="focus-ring inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 disabled:opacity-70"
        >
          {loading ? "Analysing & saving…" : "Submit review"}
          <Icon name="arrow" className="h-4 w-4" />
        </button>
      </div>
      <p className="sr-only">{total} meal types supported</p>
    </form>
  );
}
