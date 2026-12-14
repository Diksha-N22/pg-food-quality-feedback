"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/icons";

/**
 * Instant Gmail access. Shown while real Google OAuth is not configured, so the app
 * is usable immediately: the student types their Gmail address and lands on the
 * feedback dashboard. Clearly labelled as demo mode (the mailbox is not verified).
 */
export function GmailQuickSignIn({
  nextPath,
  origin,
}: {
  nextPath?: string;
  origin?: string;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function submit(event?: React.FormEvent) {
    event?.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/gmail-quick", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not sign you in.");
      router.push(nextPath || (data.role === "admin" ? "/admin" : "/student"));
      router.refresh();
    } catch (signInError) {
      setError(signInError instanceof Error ? signInError.message : "Could not sign you in.");
      setLoading(false);
    }
  }

  async function copyOrigin() {
    if (!origin) return;
    try {
      await navigator.clipboard.writeText(origin);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="rounded-2xl border border-brand-200 bg-brand-50/70 p-4">
      <div className="flex items-start gap-2">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white text-[13px] font-bold text-brand-700 shadow-sm">
          G
        </span>
        <div className="min-w-0">
          <p className="text-xs font-bold text-navy-900">Continue with your Gmail address</p>
          <p className="text-[10px] leading-relaxed text-navy-500">
            Works right now — no Google setup, no password. Enter your Gmail and you land straight on the feedback dashboard.
          </p>
        </div>
      </div>

      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="you@gmail.com"
          aria-label="Gmail address"
          className="focus-ring min-w-0 flex-1 rounded-xl border border-navy-200 bg-white px-3 py-2.5 text-sm text-navy-900 placeholder:text-navy-300"
        />
        <button
          type="button"
          onClick={() => void submit()}
          disabled={loading}
          className="focus-ring inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-brand-700 disabled:opacity-70"
        >
          {loading ? "Opening…" : "Continue"}
          <Icon name="arrow" className="h-3.5 w-3.5" />
        </button>
      </div>

      {error ? (
        <p className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-2 text-[11px] font-medium text-rose-700">{error}</p>
      ) : null}

      <p className="mt-2 text-[10px] leading-relaxed text-navy-500">
        Demo mode: this confirms the address format, not that you own the mailbox. It only creates a student account — never
        owner access. Real one-tap Google sign-in replaces it as soon as{" "}
        <span className="font-mono text-[9px]">GOOGLE_CLIENT_ID</span> is configured.
      </p>

      {origin ? (
        <details className="mt-2 rounded-lg border border-white bg-white/70 p-2 text-[10px] leading-relaxed text-navy-500">
          <summary className="cursor-pointer font-semibold text-navy-700">Admin: enable the real Google button</summary>
          <p className="mt-1.5">
            Add this exact origin as an <span className="font-semibold">Authorized JavaScript origin</span> on your Google
            OAuth Web client, then set <span className="font-mono text-[9px]">GOOGLE_CLIENT_ID</span> and restart:
          </p>
          <code className="mt-1 block break-all rounded bg-navy-900 px-2 py-1 font-mono text-[9px] text-brand-200">{origin}</code>
          <button
            type="button"
            onClick={copyOrigin}
            className="mt-1.5 rounded-md border border-navy-200 bg-white px-2 py-1 font-semibold text-navy-700"
          >
            {copied ? "Copied" : "Copy origin"}
          </button>
        </details>
      ) : null}
    </div>
  );
}
