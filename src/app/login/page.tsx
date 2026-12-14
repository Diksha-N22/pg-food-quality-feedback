import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { LoginForm } from "@/components/auth-forms";
import { Icon } from "@/components/icons";
import { getCurrentUser } from "@/lib/auth";
import { getGoogleConfig } from "@/lib/google";
import { isQuickGmailSignInEnabled } from "@/lib/gmail-quick";
import { headers } from "next/headers";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Sign in · MessPulse" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string; next?: string }>;
}) {
  const user = await getCurrentUser();
  if (user) redirect(user.role === "admin" ? "/admin" : "/student");
  const params = await searchParams;
  const role = params.role === "admin" ? "admin" : "student";
  const config = getGoogleConfig();
  const headerList = await headers();
  const host = headerList.get("host") ?? "localhost:3000";
  const proto = headerList.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  const google = {
    enabled: config.enabled,
    clientId: config.clientId,
    origin: `${proto}://${host}`,
    quickSignIn: isQuickGmailSignInEnabled(),
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden overflow-hidden bg-navy-900 lg:block">
        <Image src="/images/hero.jpg" alt="Fresh PG meal" fill priority className="object-cover opacity-45" />
        <div className="absolute inset-0 bg-gradient-to-br from-navy-950/90 via-navy-900/70 to-brand-900/70" />
        <div className="relative flex h-full flex-col justify-between p-10 text-white">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-500">
              <Icon name="logo" className="h-5 w-5" />
            </span>
            <span className="text-sm font-bold tracking-tight">MessPulse</span>
          </Link>
          <div>
            <h1 className="max-w-md text-3xl font-bold leading-tight tracking-tight">
              Food quality you can measure, not guess.
            </h1>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-navy-100/80">
              Rate meals, surface recurring problems and watch satisfaction trends with a dashboard built for a single PG
              kitchen — not a spreadsheet.
            </p>
            <ul className="mt-6 space-y-2.5 text-xs text-navy-100/90">
              {[
                "Real machine-learning sentiment analysis on written feedback",
                "Computer-vision quality checks on every meal photo",
                "Owner dashboard with meal-level trends and complaint triage",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <Icon name="check" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-300" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <p className="text-[10px] leading-relaxed text-navy-200/70">
            Image analysis flags technical quality only. It cannot verify freshness, contamination or food safety.
          </p>
        </div>
      </div>

      <div className="flex items-center justify-center bg-white px-4 py-10 sm:px-8">
        <div className="w-full max-w-sm">
          <div className="mb-6 lg:hidden">
            <Link href="/" className="flex items-center gap-2">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-600 text-white">
                <Icon name="logo" className="h-5 w-5" />
              </span>
              <span className="text-sm font-bold text-navy-900">MessPulse</span>
            </Link>
          </div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">Welcome back</p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-navy-900">Sign in to MessPulse</h2>
          <p className="mb-6 mt-1 text-xs text-navy-400">
            Students rate meals, the PG owner monitors quality. Use the Gmail box below for instant access, the demo
            accounts, or your own email and password.
          </p>
          <LoginForm initialRole={role} nextPath={params.next} google={google} />
        </div>
      </div>
    </div>
  );
}
