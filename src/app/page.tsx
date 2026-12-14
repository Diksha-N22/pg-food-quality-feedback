import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getPlatformStats } from "@/lib/analytics";
import { getModelCard } from "@/lib/ai/nlp";
import { Icon, type IconName } from "@/components/icons";
import { Badge, Card } from "@/components/ui";

export const dynamic = "force-dynamic";

const FEATURES: { icon: IconName; title: string; detail: string }[] = [
  {
    icon: "star",
    title: "Structured meal reviews",
    detail: "Breakfast, lunch and dinner ratings across taste, freshness, quantity, cleanliness and overall quality.",
  },
  {
    icon: "sparkles",
    title: "Trained NLP sentiment model",
    detail: "A Naive Bayes classifier predicts positive, negative or neutral feedback and the complaint category.",
  },
  {
    icon: "camera",
    title: "Photo quality checks",
    detail: "Brightness, focus, resolution and palette analysis on every upload, with automatic manual-inspection flags.",
  },
  {
    icon: "chart",
    title: "Owner analytics",
    detail: "Live trends by meal, recurring complaint detection, week-over-week movement and exporter-ready reports.",
  },
  {
    icon: "alert",
    title: "Complaint workflow",
    detail: "Students report problems; the owner tracks them from open to resolved with AI-assigned severity.",
  },
  {
    icon: "shield",
    title: "Secure by default",
    detail: "Scrypt password hashing, database-backed sessions, role-guarded APIs and private, metadata-stripped images.",
  },
];

export default async function LandingPage() {
  const user = await getCurrentUser();
  if (user) redirect(user.role === "admin" ? "/admin" : "/student");

  const [stats, model] = await Promise.all([getPlatformStats().catch(() => ({ reviews: 0, students: 0, averageRating: 0 })), Promise.resolve(getModelCard())]);

  return (
    <div className="min-h-screen bg-white">
      <header className="sticky top-0 z-30 border-b border-navy-100 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-600 text-white">
              <Icon name="logo" className="h-5 w-5" />
            </span>
            <span>
              <span className="block text-sm font-bold leading-tight tracking-tight text-navy-900">MessPulse</span>
              <span className="block text-[10px] font-medium uppercase tracking-[0.14em] text-navy-400">
                PG Food Quality Intelligence
              </span>
            </span>
          </Link>
          <nav className="hidden items-center gap-6 text-xs font-semibold text-navy-500 md:flex">
            <a href="#features" className="hover:text-navy-900">Features</a>
            <a href="#how" className="hover:text-navy-900">How it works</a>
            <a href="#ai" className="hover:text-navy-900">AI transparency</a>
            <Link href="/guide" className="hover:text-navy-900">Guide</Link>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/register" className="hidden rounded-xl px-3 py-2 text-xs font-semibold text-navy-600 hover:text-navy-900 sm:block">
              Create account
            </Link>
            <Link
              href="/login"
              className="focus-ring inline-flex items-center gap-1.5 rounded-xl bg-navy-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-navy-800"
            >
              Sign in <Icon name="arrow" className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden">
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-brand-50/80 via-white to-white" />
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:py-20">
          <div>
            <Badge tone="brand">
              <Icon name="sparkles" className="h-3 w-3" /> AI-assisted mess monitoring
            </Badge>
            <h1 className="mt-4 text-3xl font-bold leading-[1.1] tracking-tight text-navy-900 sm:text-5xl">
              Know exactly how your PG food is performing.
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-navy-500 sm:text-base">
              MessPulse turns daily student feedback into a live quality dashboard. Students rate each meal and upload a
              photo; a trained sentiment model and a computer-vision quality check do the analysis; you see the problems
              before they become complaints.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                href="/login"
                className="focus-ring inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700"
              >
                Open the dashboard <Icon name="arrow" className="h-4 w-4" />
              </Link>
              <Link
                href="/register"
                className="focus-ring inline-flex items-center gap-2 rounded-xl border border-navy-200 bg-white px-5 py-3 text-sm font-semibold text-navy-700 transition hover:border-brand-300"
              >
                Join as a student
              </Link>
              <Link
                href="/guide"
                className="focus-ring inline-flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-navy-600 transition hover:text-navy-900"
              >
                How to use it <Icon name="arrow" className="h-4 w-4" />
              </Link>
            </div>
            <dl className="mt-8 grid max-w-md grid-cols-3 gap-4 border-t border-navy-100 pt-5">
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-wider text-navy-400">Reviews on record</dt>
                <dd className="text-xl font-bold text-navy-900">{stats.reviews}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-wider text-navy-400">Students</dt>
                <dd className="text-xl font-bold text-navy-900">{stats.students}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-wider text-navy-400">Avg. rating</dt>
                <dd className="text-xl font-bold text-navy-900">
                  {stats.reviews > 0 ? `${stats.averageRating.toFixed(2)}★` : "—"}
                </dd>
              </div>
            </dl>
          </div>

          <div className="relative">
            <div className="relative overflow-hidden rounded-3xl border border-white/60 shadow-[0_30px_80px_-40px_rgba(10,23,39,0.5)]">
              <Image
                src="/images/hero.jpg"
                alt="Fresh Indian thali served at a PG mess"
                width={900}
                height={900}
                priority
                className="h-[340px] w-full object-cover sm:h-[420px]"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-navy-950/80 to-transparent p-5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-brand-200">Live quality signal</p>
                <p className="text-sm font-semibold text-white">Lunch · today</p>
              </div>
            </div>
            <Card className="absolute -left-3 top-6 w-44 p-3 sm:-left-6">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-navy-400">Sentiment model</p>
              <p className="mt-1 flex items-center gap-1.5 text-sm font-bold text-brand-700">
                <span className="h-2 w-2 rounded-full bg-brand-500" /> Positive 88%
              </p>
              <p className="text-[10px] text-navy-400">Naive Bayes · {model.sentiment.version}</p>
            </Card>
            <Card className="absolute -bottom-5 right-2 w-48 p-3 sm:right-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-navy-400">Photo check</p>
              <p className="mt-1 text-sm font-bold text-navy-900">Quality 86/100</p>
              <div className="mt-1 flex gap-1">
                {["#8a5a3b", "#d9b382", "#4e6b3c", "#f0e6d2"].map((color) => (
                  <span key={color} className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
                ))}
              </div>
            </Card>
          </div>
        </div>
      </section>

      <section id="features" className="border-y border-navy-100 bg-[#f8fafc] py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">Everything in one place</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-navy-900">
              A complete feedback loop between students and the kitchen
            </h2>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => (
              <Card key={feature.title} className="p-5">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-700">
                  <Icon name={feature.icon} className="h-5 w-5" />
                </span>
                <h3 className="mt-3 text-sm font-bold text-navy-900">{feature.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-navy-500">{feature.detail}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section id="how" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">How it works</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-navy-900">Three steps, no spreadsheets</h2>
            <ol className="mt-6 space-y-5">
              {[
                {
                  title: "Student submits a review",
                  detail: "Meal, five star ratings, written feedback, an optional complaint and an optional food photograph.",
                },
                {
                  title: "AI analyses and stores the record",
                  detail: "NLP classifies sentiment and complaint category; computer vision validates the photo and measures its quality. Everything is stored in PostgreSQL and linked to the submission.",
                },
                {
                  title: "Owner acts on live analytics",
                  detail: "Filter by date, inspect trends per meal, resolve complaints, download CSV/JSON reports and retrain-safe model cards.",
                },
              ].map((step, index) => (
                <li key={step.title} className="flex gap-3">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-navy-900 text-xs font-bold text-white">
                    {index + 1}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-navy-900">{step.title}</p>
                    <p className="text-xs leading-relaxed text-navy-500">{step.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <Card id="ai" className="scroll-mt-20 p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">AI transparency</p>
                <h2 className="mt-1 text-lg font-bold text-navy-900">Model card</h2>
              </div>
              <Badge tone="navy">v1</Badge>
            </div>
            <dl className="mt-4 space-y-3 text-xs">
              <div className="rounded-xl bg-navy-50/70 p-3">
                <dt className="font-semibold text-navy-800">Sentiment classifier</dt>
                <dd className="mt-1 text-navy-500">
                  {model.sentiment.algorithm}. Vocabulary {model.sentiment.vocabularySize} features. 5-fold
                  cross-validated accuracy{" "}
                  <span className="font-semibold text-brand-700">
                    {(model.sentiment.metrics.accuracy * 100).toFixed(1)}%
                  </span>{" "}
                  across {model.sentiment.metrics.validationSize} hold-out predictions.
                </dd>
              </div>
              <div className="rounded-xl bg-navy-50/70 p-3">
                <dt className="font-semibold text-navy-800">Complaint category classifier</dt>
                <dd className="mt-1 text-navy-500">
                  {model.complaint.algorithm}. 5-fold cross-validated accuracy{" "}
                  <span className="font-semibold text-brand-700">
                    {(model.complaint.metrics.accuracy * 100).toFixed(1)}%
                  </span>{" "}
                  across {model.complaint.labels.length} categories.
                </dd>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3">
                <dt className="font-semibold text-amber-900">What the AI cannot do</dt>
                <dd className="mt-1 leading-relaxed text-amber-800">
                  No image analysis can confirm freshness, contamination or food safety. Automated checks flag photos for
                  human inspection; they never certify that food is safe to eat.
                </dd>
              </div>
            </dl>
            <p className="mt-3 text-[10px] leading-relaxed text-navy-400">{model.limitations[0]}</p>
          </Card>
        </div>
      </section>

      <section className="border-t border-navy-100 bg-navy-900 py-12">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 sm:px-6 lg:flex-row lg:items-center">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-white">Ready to see your kitchen data clearly?</h2>
            <p className="mt-1 max-w-xl text-xs leading-relaxed text-navy-200">
              Sign in with the demo student or owner account, or register a new student profile. Empty states are handled
              properly — the dashboard only shows records that actually exist.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/login" className="focus-ring rounded-xl bg-brand-500 px-5 py-3 text-sm font-semibold text-white hover:bg-brand-400">
              Sign in
            </Link>
            <Link
              href="/register"
              className="focus-ring rounded-xl border border-white/20 px-5 py-3 text-sm font-semibold text-white hover:bg-white/10"
            >
              Student registration
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-navy-100 py-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 text-[11px] text-navy-400 sm:flex-row sm:px-6">
          <p>
            MessPulse · AI-Based PG Food Quality Checker ·{" "}
            <Link href="/guide" className="font-semibold text-navy-600 hover:underline">
              operating guide
            </Link>
          </p>
          <p>Next.js · PostgreSQL · Drizzle · Chart.js · Naive Bayes NLP · libvips CV</p>
        </div>
      </footer>
    </div>
  );
}
