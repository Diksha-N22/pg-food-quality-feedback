"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/icons";

export function ComplaintActions({
  id,
  status,
  adminNote,
}: {
  id: string;
  status: string;
  adminNote: string | null;
}) {
  const router = useRouter();
  const [nextStatus, setNextStatus] = useState(status);
  const [note, setNote] = useState(adminNote ?? "");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function save() {
    setSaving(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/complaints/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus, adminNote: note }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Unable to update the complaint.");
      setMessage("Updated");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to update.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mt-3 rounded-xl bg-navy-50/70 p-3">
      <div className="grid gap-2 sm:grid-cols-[140px_1fr_auto] sm:items-center">
        <select
          value={nextStatus}
          onChange={(event) => setNextStatus(event.target.value)}
          className="focus-ring rounded-lg border border-navy-200 bg-white px-2.5 py-2 text-[11px] font-medium text-navy-800"
          aria-label="Complaint status"
        >
          <option value="open">Open</option>
          <option value="in_review">In review</option>
          <option value="resolved">Resolved</option>
        </select>
        <input
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={500}
          placeholder="Owner note — what action was taken?"
          className="focus-ring rounded-lg border border-navy-200 px-2.5 py-2 text-[11px] text-navy-800 placeholder:text-navy-300"
        />
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="focus-ring inline-flex items-center justify-center gap-1.5 rounded-lg bg-brand-600 px-3 py-2 text-[11px] font-semibold text-white hover:bg-brand-700 disabled:opacity-70"
        >
          {saving ? "Saving…" : "Update"}
          <Icon name="check" className="h-3.5 w-3.5" />
        </button>
      </div>
      {message ? <p className="mt-1.5 text-[10px] font-medium text-navy-500">{message}</p> : null}
    </div>
  );
}

export function SampleDataManager({ hasDemoData }: { hasDemoData: boolean }) {
  const router = useRouter();
  const [loading, setLoading] = useState<"load" | "clear" | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function run(action: "load" | "clear") {
    setLoading(action);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/sample-data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Action failed.");
      setMessage(
        action === "clear"
          ? "Sample records removed. The dashboard now reflects real submissions only."
          : "Sample dataset generated through the live AI pipeline.",
      );
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Action failed.");
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3">
      <p className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-900">
        <Icon name="sparkles" className="h-3.5 w-3.5" /> Demonstration dataset
      </p>
      <p className="mt-1 text-[10px] leading-relaxed text-amber-800">
        {hasDemoData
          ? "Some records are seeded sample students (marked sample). Every metric below is still computed live from the database."
          : "The database is empty. Load a clearly-labelled sample dataset to explore the analytics, or ask students to register."}
      </p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => run("load")}
          disabled={loading !== null}
          className="focus-ring rounded-lg bg-amber-600 px-2.5 py-1.5 text-[10px] font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
        >
          {loading === "load" ? "Generating…" : hasDemoData ? "Reload sample data" : "Load sample data"}
        </button>
        {hasDemoData ? (
          <button
            type="button"
            onClick={() => run("clear")}
            disabled={loading !== null}
            className="focus-ring rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-[10px] font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-60"
          >
            {loading === "clear" ? "Removing…" : "Remove sample records"}
          </button>
        ) : null}
      </div>
      {message ? <p className="mt-1.5 text-[10px] font-medium text-amber-900">{message}</p> : null}
    </div>
  );
}

export function ExportButtons({ from, to }: { from: string; to: string }) {
  const links = [
    { type: "reviews", label: "Reviews CSV" },
    { type: "complaints", label: "Complaints CSV" },
    { type: "summary", label: "Summary report CSV" },
  ];
  return (
    <div className="flex flex-wrap gap-1.5">
      {links.map((link) => (
        <a
          key={link.type}
          href={`/api/reports?type=${link.type}&format=csv&from=${from}&to=${to}`}
          className="focus-ring inline-flex items-center gap-1.5 rounded-lg border border-navy-200 bg-white px-2.5 py-2 text-[10px] font-semibold text-navy-700 hover:border-brand-300"
        >
          <Icon name="download" className="h-3.5 w-3.5" /> {link.label}
        </a>
      ))}
    </div>
  );
}
