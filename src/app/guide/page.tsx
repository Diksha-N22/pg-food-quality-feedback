import Link from "next/link";
import type { Metadata } from "next";
import { Icon } from "@/components/icons";
import { Badge, Card, Notice } from "@/components/ui";
import { DEFAULT_ADMIN_EMAIL, DEFAULT_ADMIN_PASSWORD, getCurrentUser } from "@/lib/auth";
import { getGoogleConfig } from "@/lib/google";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Operating guide · MessPulse" };

const STUDENT_STEPS = [
  {
    title: "Open the app and sign in",
    detail:
      "Tap Sign in on the home page. Use the demo student (student@messpulse.pg / Student@12345) or register a new account with any email, including a Gmail address.",
  },
  {
    title: "Choose the meal",
    detail: "The form preselects breakfast, lunch or dinner based on the time of day — change it with one tap if needed.",
  },
  {
    title: "Tap the stars",
    detail:
      "Give an overall rating plus taste, freshness, quantity and cleanliness. All five are required so the owner can compare meals fairly.",
  },
  {
    title: "Write your feedback",
    detail:
      "Describe what you actually tasted and saw (at least 8 characters). The trained sentiment model reads the wording, so specific comments produce better analytics. Add a suggestion if you want.",
  },
  {
    title: "Take or choose a photo",
    detail:
      "Tap Take a photo to open your phone camera (allow camera permission when the browser asks) or Choose from gallery to upload an existing JPG/PNG/WEBP under 6 MB. Photograph the plate from above in good light. On a laptop both buttons open a normal file picker.",
  },
  {
    title: "Submit and check the result",
    detail:
      "After submitting you immediately see the predicted sentiment with confidence, the detected problem category (if any) and the image quality score. Your review is saved in the database at the same moment.",
  },
  {
    title: "Track your history",
    detail:
      "My reviews lists everything you have submitted with its AI sentiment; Complaints shows the status and the owner's response.",
  },
];

const OWNER_STEPS = [
  {
    title: "Sign in as the owner",
    detail: `Open /login, switch to PG owner, and use ${DEFAULT_ADMIN_EMAIL} / ${DEFAULT_ADMIN_PASSWORD} (or the GOOGLE_OWNER_EMAIL Google account once Google sign-in is enabled).`,
  },
  {
    title: "Pick a date window",
    detail:
      "Every dashboard page has From/To dates plus 7/30/90-day shortcuts. All figures recompute from PostgreSQL for that window — nothing is hardcoded.",
  },
  {
    title: "Read the overview",
    detail:
      "Cards show review volume, average quality (with week-over-week change), positive share and open complaints. Alerts surface declining ratings, weak meals, recurring problems and photos needing inspection.",
  },
  {
    title: "Dig into reviews and complaints",
    detail:
      "Reviews can be filtered by meal, sentiment and AI category. Complaints have a triage category/severity; set a status (open → in review → resolved) and write a note the student will see.",
  },
  {
    title: "Inspect flagged photos",
    detail:
      "Food photos shows brightness, sharpness, colourfulness, palette and the experimental category guess. Flagged images mean “look at this photo”, never “this food is unsafe”.",
  },
  {
    title: "Download reports",
    detail: "Reports exports the summary, all reviews and the complaint register as CSV (or JSON) for the selected dates.",
  },
  {
    title: "Manage demonstration data",
    detail:
      "The yellow banner on Overview can load or remove the clearly-labelled sample dataset. Remove it before a live demo if you want only real submissions.",
  },
];

export default async function GuidePage() {
  const user = await getCurrentUser();
  const google = getGoogleConfig();
  const home = user ? (user.role === "admin" ? "/admin" : "/student") : "/login";

  return (
    <div className="app-surface min-h-screen">
      <header className="border-b border-navy-100 bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-600 text-white">
              <Icon name="logo" className="h-5 w-5" />
            </span>
            <span>
              <span className="block text-sm font-bold leading-tight text-navy-900">MessPulse</span>
              <span className="block text-[10px] uppercase tracking-wider text-navy-400">Operating guide</span>
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <Link href="/register" className="hidden text-xs font-semibold text-navy-500 hover:text-navy-900 sm:block">
              Create account
            </Link>
            <Link
              href={home}
              className="focus-ring inline-flex items-center gap-1.5 rounded-xl bg-navy-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-navy-800"
            >
              {user ? "Open dashboard" : "Sign in"} <Icon name="arrow" className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">How to operate MessPulse</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-navy-900 sm:text-3xl">
            Student, owner and Gmail sign-in instructions
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-navy-500">
            Everything is already working in this deployment. Use the demo accounts below, or create your own account. The
            screenshot-free steps cover taking a food photo on a phone, where each dashboard screen lives, and how to switch
            on one-tap Google sign-in with your Gmail address.
          </p>
        </div>

        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-bold text-navy-900">Demo accounts</p>
            <Badge tone={google.enabled ? "brand" : "amber"}>
              Google sign-in {google.enabled ? "enabled" : "not configured"}
            </Badge>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {[
              { role: "Student", email: "student@messpulse.pg", password: "Student@12345", note: "Sees reviews + complaints" },
              { role: "PG owner", email: DEFAULT_ADMIN_EMAIL, password: DEFAULT_ADMIN_PASSWORD, note: "Full analytics dashboard" },
              { role: "New student", email: "you@gmail.com", password: "your choice", note: "Register with any email" },
            ].map((account) => (
              <div key={account.role} className="rounded-xl border border-navy-100 bg-navy-50/50 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-navy-400">{account.role}</p>
                <p className="mt-1 break-all font-mono text-[11px] font-semibold text-navy-800">{account.email}</p>
                <p className="break-all font-mono text-[11px] text-navy-500">{account.password}</p>
                <p className="mt-1 text-[10px] text-navy-400">{account.note}</p>
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href="/login" className="focus-ring rounded-lg bg-brand-600 px-3 py-2 text-[11px] font-semibold text-white hover:bg-brand-700">
              Go to sign in
            </Link>
            <Link href="/register" className="focus-ring rounded-lg border border-navy-200 bg-white px-3 py-2 text-[11px] font-semibold text-navy-700 hover:border-brand-300">
              Create a student account
            </Link>
          </div>
        </Card>

        <Card id="gmail" className="scroll-mt-20 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-bold text-navy-900">Signing in with your Gmail account</p>
              <p className="text-[11px] text-navy-400">Two options — the first works right now, the second gives the one-tap Google button.</p>
            </div>
            <Icon name="shield" className="h-5 w-5 text-brand-600" />
          </div>

          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <div className="rounded-xl border border-brand-100 bg-brand-50/60 p-3">
              <p className="text-[11px] font-semibold text-brand-900">Option A · Gmail address, no password (available now, demo mode)</p>
              <ol className="mt-1.5 space-y-1 text-[11px] leading-relaxed text-brand-900/80">
                <li>1. Open <span className="font-semibold">Sign in</span>.</li>
                <li>2. Type your Gmail address in the green <span className="font-semibold">Continue with your Gmail address</span> box and press Continue.</li>
                <li>3. A student account is created instantly (or reused) and you land on the feedback dashboard.</li>
              </ol>
              <p className="mt-2 text-[10px] text-brand-900/70">
                No email is sent, so no verification mail is required. This mode proves the address format, not mailbox
                ownership — it can only create student accounts and is disabled automatically once real Google OAuth is
                configured. Prefer the email + password form if you want a password login.
              </p>
            </div>

            <div className="rounded-xl border border-navy-100 bg-navy-50/50 p-3">
              <p className="text-[11px] font-semibold text-navy-800">Option B · one-tap “Continue with Google”</p>
              <p className="mt-1 text-[11px] leading-relaxed text-navy-600">
                This needs a Google OAuth Client ID owned by the PG administration, so it is a deployment setting rather than
                something a student can switch on. Status here:{" "}
                <span className="font-semibold">{google.enabled ? "enabled — the Google button is shown on the sign-in page." : "not configured, so the Google button is hidden."}</span>
              </p>
              <ol className="mt-2 space-y-1 text-[11px] leading-relaxed text-navy-600">
                <li>1. In Google Cloud Console create/select a project → OAuth consent screen (External, add yourself as a test user).</li>
                <li>2. Credentials → Create credentials → OAuth client ID → Web application.</li>
                <li>3. Add authorised JavaScript origins: <span className="font-mono text-[10px]">http://localhost:3000</span> and this deployment&apos;s preview URL.</li>
                <li>4. Add environment variables and restart: <span className="font-mono text-[10px]">GOOGLE_CLIENT_ID=…apps.googleusercontent.com</span> and, to give your Gmail owner access, <span className="font-mono text-[10px]">GOOGLE_OWNER_EMAIL=you@gmail.com</span>.</li>
                <li>5. Reload this page: the Google button appears on both the sign-in and registration screens.</li>
              </ol>
            </div>
          </div>
          <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/80 p-3">
            <p className="text-[11px] font-bold text-amber-900">“Continue with Google” does nothing / shows an error?</p>
            <p className="mt-1 text-[11px] leading-relaxed text-amber-900/85">
              That button only works after the PG adds a Google OAuth Client ID. The most common causes are:
            </p>
            <ul className="mt-1.5 space-y-1 text-[11px] leading-relaxed text-amber-900/85">
              <li>• <span className="font-semibold">No client ID configured</span> — the button is then hidden and the Gmail box above is shown instead.</li>
              <li>• <span className="font-semibold">Origin not authorised</span> — add this deployment&apos;s exact origin (including https://) to the OAuth client&apos;s Authorized JavaScript origins. The sign-in page can copy the exact value for you.</li>
              <li>• <span className="font-semibold">Consent screen in “Testing”</span> — add your Gmail address under Test users, or publish the app.</li>
              <li>• <span className="font-semibold">Popups or third-party cookies blocked</span> — allow them for this site, or try a normal (non-incognito) window.</li>
            </ul>
            <p className="mt-1.5 text-[11px] leading-relaxed text-amber-900/85">
              Meanwhile you can always use <span className="font-semibold">Continue with your Gmail address</span> on the sign-in
              page: it signs you in instantly and shows the feedback dashboard.
            </p>
          </div>

          <Notice tone="info" title="Security model">
            The Google button uses Google Identity Services. The ID token is verified server-side against Google&apos;s token
            service, with the audience pinned to this deployment&apos;s client ID and the email required to be verified. A
            Google sign-in creates a normal student account on first use; only the address configured in{" "}
            <span className="font-mono">GOOGLE_OWNER_EMAIL</span> (or an existing owner account) receives dashboard access.
          </Notice>
        </Card>

        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="p-5">
            <p className="flex items-center gap-2 text-sm font-bold text-navy-900">
              <Icon name="star" className="h-4 w-4 text-brand-600" /> As a student — including food photos
            </p>
            <ol className="mt-3 space-y-2.5">
              {STUDENT_STEPS.map((step, index) => (
                <li key={step.title} className="flex gap-2.5">
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-navy-900 text-[10px] font-bold text-white">
                    {index + 1}
                  </span>
                  <div>
                    <p className="text-[11px] font-semibold text-navy-800">{step.title}</p>
                    <p className="text-[11px] leading-relaxed text-navy-500">{step.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-[10px] leading-relaxed text-amber-900">
              <span className="font-semibold">Camera not opening?</span> Use Choose from gallery instead, check the browser&apos;s
              camera permission for this site, or try Chrome/Safari on your phone. Every upload is re-encoded and stripped of
              location metadata before it is stored.
            </div>
          </Card>

          <Card className="p-5">
            <p className="flex items-center gap-2 text-sm font-bold text-navy-900">
              <Icon name="dashboard" className="h-4 w-4 text-brand-600" /> As the PG owner — dashboard tour
            </p>
            <ol className="mt-3 space-y-2.5">
              {OWNER_STEPS.map((step, index) => (
                <li key={step.title} className="flex gap-2.5">
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-600 text-[10px] font-bold text-white">
                    {index + 1}
                  </span>
                  <div>
                    <p className="text-[11px] font-semibold text-navy-800">{step.title}</p>
                    <p className="text-[11px] leading-relaxed text-navy-500">{step.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <Card className="p-5">
          <p className="text-sm font-bold text-navy-900">Where to find each screen</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {[
              ["Student home", "/student", "Today's meals, history, AI explainer"],
              ["Rate a meal", "/student/review", "Stars, feedback, camera / gallery photo"],
              ["My reviews", "/student/reviews", "Every review with sentiment and photo score"],
              ["Complaints", "/student/complaints", "Report a problem, track status"],
              ["Owner overview", "/admin", "KPIs, trends, alerts, summaries"],
              ["Reviews explorer", "/admin/reviews", "Filter by meal, sentiment, category"],
              ["Complaint desk", "/admin/complaints", "Triage, status, owner notes"],
              ["Food photos", "/admin/images", "Quality metrics and flags"],
              ["AI insights", "/admin/insights", "Model card, CV metrics, audit log"],
              ["Reports", "/admin/reports", "CSV/JSON exports, schema, deployment"],
            ].map(([label, href, detail]) => (
              <Link
                key={href}
                href={href}
                className="rounded-xl border border-navy-100 bg-white p-3 transition hover:border-brand-300 hover:bg-brand-50/30"
              >
                <p className="text-[11px] font-semibold text-navy-800">{label}</p>
                <p className="font-mono text-[10px] text-brand-700">{href}</p>
                <p className="mt-0.5 text-[10px] text-navy-400">{detail}</p>
              </Link>
            ))}
          </div>
        </Card>

        <Notice tone="warning" title="What the AI does and does not do">
          Sentiment and complaint categories come from a trained Naive Bayes model on text; photo checks measure technical
          quality and suggest an experimental category. None of this can confirm freshness, contamination or food safety. If
          you suspect spoiled food, tell the owner immediately and do not eat it.
        </Notice>

        <div className="flex flex-wrap gap-2">
          <Link href="/login" className="focus-ring rounded-xl bg-brand-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-brand-700">
            Sign in now
          </Link>
          <Link href="/register" className="focus-ring rounded-xl border border-navy-200 bg-white px-4 py-2.5 text-xs font-semibold text-navy-700 hover:border-brand-300">
            Register with Gmail
          </Link>
          <Link href="/" className="focus-ring rounded-xl px-4 py-2.5 text-xs font-semibold text-navy-500 hover:text-navy-900">
            Back to home
          </Link>
        </div>
      </main>
    </div>
  );
}
