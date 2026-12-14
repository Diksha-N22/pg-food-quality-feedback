"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { GoogleSignIn } from "@/components/google-signin";
import { GmailQuickSignIn } from "@/components/gmail-quick-signin";

type Mode = "login" | "register";

const inputClass =
  "w-full rounded-xl border border-navy-200 bg-white px-3.5 py-2.5 text-sm text-navy-900 placeholder:text-navy-300 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20";

type GoogleConfig = { enabled: boolean; clientId: string; origin?: string; quickSignIn?: boolean };

export function LoginForm({
  initialRole = "student",
  nextPath,
  google = { enabled: false, clientId: "" },
}: {
  initialRole?: "student" | "admin";
  nextPath?: string;
  google?: GoogleConfig;
}) {
  const router = useRouter();
  const [role, setRole] = useState<"student" | "admin">(initialRole);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, role }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Unable to sign in.");
      const destination = nextPath || (data.role === "admin" ? "/admin" : "/student");
      router.push(destination);
      router.refresh();
    } catch (submissionError) {
      setError(submissionError instanceof Error ? submissionError.message : "Unable to sign in.");
      setLoading(false);
    }
  }

  function fillDemo(kind: "student" | "admin") {
    setRole(kind);
    if (kind === "admin") {
      setEmail("admin@messpulse.pg");
      setPassword("Admin@12345");
    } else {
      setEmail("student@messpulse.pg");
      setPassword("Student@12345");
    }
    setError(null);
  }

  return (
    <div>
      <div className="mb-4 space-y-3">
        {google.enabled ? (
          <GoogleSignIn enabled clientId={google.clientId} nextPath={nextPath} />
        ) : google.quickSignIn === false ? (
          <GoogleSignIn enabled={false} clientId="" nextPath={nextPath} />
        ) : (
          <GmailQuickSignIn nextPath={nextPath} origin={google.origin} />
        )}
        <div className="flex items-center gap-2">
          <span className="h-px flex-1 bg-navy-100" />
          <span className="text-[10px] font-semibold uppercase tracking-wider text-navy-300">or use email & password</span>
          <span className="h-px flex-1 bg-navy-100" />
        </div>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-1 rounded-xl bg-navy-50 p-1">
        {(["student", "admin"] as const).map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => setRole(option)}
            className={`focus-ring rounded-lg px-3 py-2 text-xs font-semibold capitalize transition ${
              role === option ? "bg-white text-navy-900 shadow-sm" : "text-navy-400 hover:text-navy-700"
            }`}
          >
            {option === "admin" ? "PG owner" : "Student"}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="space-y-4">
        <div>
          <label htmlFor="email" className="mb-1.5 block text-xs font-semibold text-navy-600">
            Email address
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder={role === "admin" ? "admin@messpulse.pg" : "you@example.com"}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="password" className="mb-1.5 block text-xs font-semibold text-navy-600">
            Password
          </label>
          <input
            id="password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="••••••••"
            className={inputClass}
          />
        </div>

        {error ? (
          <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{error}</p>
        ) : null}

        <button
          type="submit"
          disabled={loading}
          className="focus-ring flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {loading ? "Signing in…" : `Sign in as ${role === "admin" ? "owner" : "student"}`}
          <Icon name="arrow" className="h-4 w-4" />
        </button>
      </form>

      <div className="mt-5 rounded-xl border border-navy-100 bg-navy-50/60 p-3">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-navy-500">Demo accounts</p>
        <div className="mt-2 grid gap-2">
          <button
            type="button"
            onClick={() => fillDemo("student")}
            className="focus-ring flex items-center justify-between rounded-lg bg-white px-3 py-2 text-left text-[11px] text-navy-600 ring-1 ring-navy-100 hover:ring-brand-300"
          >
            <span>
              <span className="font-semibold text-navy-800">Student</span> · student@messpulse.pg
            </span>
            <span className="font-mono text-[10px]">Student@12345</span>
          </button>
          <button
            type="button"
            onClick={() => fillDemo("admin")}
            className="focus-ring flex items-center justify-between rounded-lg bg-white px-3 py-2 text-left text-[11px] text-navy-600 ring-1 ring-navy-100 hover:ring-brand-300"
          >
            <span>
              <span className="font-semibold text-navy-800">Owner</span> · admin@messpulse.pg
            </span>
            <span className="font-mono text-[10px]">Admin@12345</span>
          </button>
        </div>
        <p className="mt-2 text-[10px] leading-relaxed text-navy-400">
          Demo data is generated through the real AI pipeline and is labelled in the owner dashboard. You can remove it at
          any time.
        </p>
      </div>

      <p className="mt-5 text-center text-xs text-navy-400">
        New student?{" "}
        <Link href="/register" className="font-semibold text-brand-700 hover:underline">
          Create an account
        </Link>
      </p>
      <p className="mt-2 text-center text-[11px] text-navy-400">
        <Link href="/guide" className="font-semibold text-brand-700 hover:underline">
          Operating guide
        </Link>{" "}
        · how to take food photos & use the dashboard
      </p>
    </div>
  );
}

export function RegisterForm({ google = { enabled: false, clientId: "" } }: { google?: GoogleConfig }) {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", password: "", roomNo: "", phone: "" });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Unable to create the account.");
      router.push("/student");
      router.refresh();
    } catch (submissionError) {
      setError(submissionError instanceof Error ? submissionError.message : "Unable to create the account.");
      setLoading(false);
    }
  }

  const update = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));

  return (
    <form onSubmit={submit} className="space-y-3.5">
      {google.enabled ? (
        <GoogleSignIn enabled clientId={google.clientId} />
      ) : google.quickSignIn === false ? (
        <GoogleSignIn enabled={false} clientId="" />
      ) : (
        <GmailQuickSignIn origin={google.origin} />
      )}
      <div className="flex items-center gap-2">
        <span className="h-px flex-1 bg-navy-100" />
        <span className="text-[10px] font-semibold uppercase tracking-wider text-navy-300">or register with email</span>
        <span className="h-px flex-1 bg-navy-100" />
      </div>
      <div>
        <label className="mb-1.5 block text-xs font-semibold text-navy-600" htmlFor="name">
          Full name
        </label>
        <input id="name" required value={form.name} onChange={update("name")} className={inputClass} placeholder="Aarav Sharma" />
      </div>
      <div>
        <label className="mb-1.5 block text-xs font-semibold text-navy-600" htmlFor="reg-email">
          Email address
        </label>
        <input
          id="reg-email"
          type="email"
          required
          value={form.email}
          onChange={update("email")}
          className={inputClass}
          placeholder="you@example.com"
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-navy-600" htmlFor="room">
            Room number <span className="font-normal text-navy-300">(optional)</span>
          </label>
          <input id="room" value={form.roomNo} onChange={update("roomNo")} className={inputClass} placeholder="B-204" />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-navy-600" htmlFor="phone">
            Phone <span className="font-normal text-navy-300">(optional)</span>
          </label>
          <input id="phone" value={form.phone} onChange={update("phone")} className={inputClass} placeholder="98765 43210" />
        </div>
      </div>
      <div>
        <label className="mb-1.5 block text-xs font-semibold text-navy-600" htmlFor="reg-password">
          Password
        </label>
        <input
          id="reg-password"
          type="password"
          required
          minLength={8}
          value={form.password}
          onChange={update("password")}
          className={inputClass}
          placeholder="At least 8 characters with a number"
        />
      </div>

      {error ? (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{error}</p>
      ) : null}

      <button
        type="submit"
        disabled={loading}
        className="focus-ring flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 disabled:opacity-70"
      >
        {loading ? "Creating account…" : "Create student account"}
        <Icon name="arrow" className="h-4 w-4" />
      </button>

      <p className="text-center text-[11px] text-navy-400">
        Passwords are hashed with scrypt before storage. Your email is never shown publicly.
      </p>
      <p className="text-center text-xs text-navy-400">
        Already registered?{" "}
        <Link href="/login" className="font-semibold text-brand-700 hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
