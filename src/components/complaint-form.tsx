"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/icons";

const CATEGORIES = [
  ["taste", "Taste / seasoning"],
  ["freshness", "Freshness / spoilage"],
  ["quantity", "Portion / quantity"],
  ["hygiene", "Hygiene / cleanliness"],
  ["service", "Staff / service"],
  ["timing", "Meal timing"],
  ["variety", "Menu variety"],
  ["other", "Something else"],
] as const;

export function ComplaintForm() {
  const router = useRouter();
  const [category, setCategory] = useState<string>("hygiene");
  const [severity, setSeverity] = useState<string>("medium");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);
    try {
      const response = await fetch("/api/complaints", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category, severity, description }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Unable to submit the complaint.");
      setSuccess(
        `Complaint logged. The triage model suggests category "${data.ai.category}" (${Math.round(
          data.ai.confidence * 100,
        )}% confidence). The owner can now see it in the dashboard.`,
      );
      setDescription("");
      router.refresh();
    } catch (submissionError) {
      setError(submissionError instanceof Error ? submissionError.message : "Unable to submit the complaint.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-xs font-semibold text-navy-600">
          Category
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            className="focus-ring mt-1 w-full rounded-xl border border-navy-200 bg-white px-3 py-2.5 text-xs font-normal text-navy-800"
          >
            {CATEGORIES.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-xs font-semibold text-navy-600">
          How serious is it?
          <select
            value={severity}
            onChange={(event) => setSeverity(event.target.value)}
            className="focus-ring mt-1 w-full rounded-xl border border-navy-200 bg-white px-3 py-2.5 text-xs font-normal text-navy-800"
          >
            <option value="low">Low — minor inconvenience</option>
            <option value="medium">Medium — needs attention</option>
            <option value="high">High — hygiene or health risk</option>
          </select>
        </label>
      </div>
      <label className="block text-xs font-semibold text-navy-600">
        What happened?
        <textarea
          required
          minLength={12}
          maxLength={800}
          rows={3}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="Describe the problem with the meal, the time and what you noticed…"
          className="focus-ring mt-1 w-full rounded-xl border border-navy-200 px-3 py-2.5 text-sm font-normal text-navy-900 placeholder:text-navy-300"
        />
      </label>
      {error ? <p className="rounded-lg bg-rose-50 px-3 py-2 text-[11px] font-medium text-rose-700">{error}</p> : null}
      {success ? <p className="rounded-lg bg-brand-50 px-3 py-2 text-[11px] font-medium text-brand-800">{success}</p> : null}
      <button
        type="submit"
        disabled={loading}
        className="focus-ring inline-flex items-center gap-2 rounded-xl bg-navy-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-navy-800 disabled:opacity-70"
      >
        {loading ? "Submitting…" : "Submit complaint"}
        <Icon name="arrow" className="h-3.5 w-3.5" />
      </button>
    </form>
  );
}
