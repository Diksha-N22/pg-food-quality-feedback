import { requireAdmin } from "@/lib/auth";
import { resolveRange } from "@/lib/analytics";
import { DateRangeFilter } from "@/components/filters";
import { Badge, Card, Notice, PageHeader } from "@/components/ui";
import { Icon } from "@/components/icons";
import { formatDate } from "@/lib/validation";

export const dynamic = "force-dynamic";

const REPORTS = [
  {
    type: "summary",
    title: "Food quality summary report",
    detail: "KPIs, weekly trend, complaint categories, flag counts, generated summaries and model versions in one document.",
    accent: "brand" as const,
  },
  {
    type: "reviews",
    title: "All reviews export",
    detail: "One row per review with every rating, sentiment label, confidence, category, comment and sample flag.",
    accent: "navy" as const,
  },
  {
    type: "complaints",
    title: "Complaints register",
    detail: "Raised complaints with student, room, category, AI severity, status and owner notes.",
    accent: "amber" as const,
  },
];

const SCHEMA = [
  {
    table: "students",
    detail: "id (uuid), name, email (unique), password_hash (scrypt), room_no, phone, is_demo, created_at",
    relationships: "1 → many food_reviews, complaints, food_images",
  },
  {
    table: "admins",
    detail: "id (uuid), name, email (unique), password_hash, role, created_at",
    relationships: "Authenticates the owner console",
  },
  {
    table: "sessions",
    detail: "id (sha-256 of cookie token), user_id, role, expires_at, created_at",
    relationships: "Polymorphic session for students and admins",
  },
  {
    table: "food_reviews",
    detail:
      "id, student_id → students, meal_type, review_date, taste/freshness/quantity/cleanliness/overall ratings, comment, suggestions, sentiment, sentiment_confidence, primary_category, complaint_flagged, ai_model_version, is_demo",
    relationships: "many food_reviews → 1 student; 1 → many food_images, ai_analysis, complaints",
  },
  {
    table: "food_images",
    detail:
      "id, review_id → food_reviews, student_id → students, mime_type, width, height, image_data (base64 webp), thumbnail_data, brightness, sharpness, colorfulness, dominant_colors (jsonb), detected_category, category_confidence, quality_score, flagged, flags (jsonb), vision_model_version",
    relationships: "many images → 1 review (cascade delete), owner-only image endpoint",
  },
  {
    table: "complaints",
    detail:
      "id, student_id → students, review_id → food_reviews (nullable), category, description, severity, status, admin_note, created_at, updated_at",
    relationships: "many complaints → 1 student, optionally 1 review",
  },
  {
    table: "ai_analysis",
    detail:
      "id, review_id, image_id, complaint_id, analysis_type, label, confidence, scores (jsonb), model_version, summary, created_at",
    relationships: "Audit trail for every model prediction",
  },
];

export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const range = resolveRange(params.from, params.to);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Exports & documentation"
        title="Reports"
        description="Generate downloadable reports from live database records. Every export reflects the selected date window."
        actions={<DateRangeFilter from={range.from} to={range.to} path="/admin/reports" />}
      />

      <Card className="border-brand-200 bg-brand-50/50 p-4">
        <p className="text-[11px] leading-relaxed text-brand-900">
          <span className="font-semibold">Selected period:</span> {formatDate(range.from)} → {formatDate(range.to)}. Reports
          are generated on request from PostgreSQL — nothing is cached or pre-baked.
        </p>
      </Card>

      <div className="grid gap-3 lg:grid-cols-3">
        {REPORTS.map((report) => (
          <Card key={report.type} className="flex flex-col p-5">
            <div className="flex items-start justify-between">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-navy-50 text-navy-700">
                <Icon name="download" className="h-5 w-5" />
              </span>
              <Badge tone={report.accent}>{report.type}</Badge>
            </div>
            <p className="mt-3 text-sm font-bold text-navy-900">{report.title}</p>
            <p className="mt-1 flex-1 text-[11px] leading-relaxed text-navy-500">{report.detail}</p>
            <div className="mt-3 flex gap-1.5">
              <a
                href={`/api/reports?type=${report.type}&format=csv&from=${range.from}&to=${range.to}`}
                className="focus-ring inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-navy-900 px-3 py-2 text-[11px] font-semibold text-white hover:bg-navy-800"
              >
                Download CSV
              </a>
              <a
                href={`/api/reports?type=${report.type}&format=json&from=${range.from}&to=${range.to}`}
                className="focus-ring inline-flex items-center justify-center gap-1.5 rounded-lg border border-navy-200 bg-white px-3 py-2 text-[11px] font-semibold text-navy-700 hover:border-brand-300"
              >
                JSON
              </a>
            </div>
          </Card>
        ))}
      </div>

      <Notice tone="info" title="Report contents & compatibility">
        CSV exports open directly in Excel or Google Sheets. The summary JSON bundle contains the KPIs, meal breakdown,
        weekly series, complaint categories, alerts, flagged images and the active model card, so it can be consumed by
        other dashboards. Student emails are never included in exports — only names and rooms needed for follow-up.
      </Notice>

      <Card className="overflow-hidden">
        <div className="px-5 py-4">
          <p className="text-sm font-bold text-navy-900">Database schema & relationships</p>
          <p className="text-[11px] text-navy-400">
            PostgreSQL tables created with Drizzle ORM (equivalents of the requested students / admins / food_reviews /
            food_images / complaints / ai_analysis design).
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-[11px]">
            <thead className="bg-navy-50/70 text-[10px] uppercase tracking-wider text-navy-400">
              <tr>
                <th className="px-5 py-2 font-semibold">Table</th>
                <th className="px-3 py-2 font-semibold">Columns</th>
                <th className="px-5 py-2 font-semibold">Relationships</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-100">
              {SCHEMA.map((table) => (
                <tr key={table.table} className="align-top">
                  <td className="px-5 py-3 font-mono text-[10px] font-semibold text-navy-900">{table.table}</td>
                  <td className="px-3 py-3 leading-relaxed text-navy-500">{table.detail}</td>
                  <td className="px-5 py-3 leading-relaxed text-navy-500">{table.relationships}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <p className="text-sm font-bold text-navy-900">Security & validation in this build</p>
          <ul className="mt-2 space-y-1.5 text-[11px] leading-relaxed text-navy-600">
            <li>• scrypt password hashing with a per-user salt and timing-safe comparison.</li>
            <li>• Opaque 256-bit session tokens stored as SHA-256 hashes; httpOnly, sameSite cookies with expiry.</li>
            <li>• Server-side role guards on every page and REST endpoint; students can never query other students&apos; data.</li>
            <li>• Zod schema validation for registration, login, reviews, complaints and status updates.</li>
            <li>• Uploads limited to JPG/JPEG/PNG/WEBP, 6 MB, decoded and re-encoded by libvips (strips EXIF/GPS).</li>
            <li>• Images served through an authorised endpoint, never from a public directory.</li>
            <li>• Owner-only APIs: analytics, exports, complaint updates and sample-data management.</li>
          </ul>
        </Card>
        <Card className="p-5">
          <p className="text-sm font-bold text-navy-900">Deployment checklist</p>
          <ol className="mt-2 space-y-1.5 text-[11px] leading-relaxed text-navy-600">
            <li>1. Provision PostgreSQL and set <code className="rounded bg-navy-50 px-1">DATABASE_URL</code>.</li>
            <li>2. Run <code className="rounded bg-navy-50 px-1">npx drizzle-kit push</code> to create the tables.</li>
            <li>3. Set <code className="rounded bg-navy-50 px-1">ADMIN_EMAIL</code> / <code className="rounded bg-navy-50 px-1">ADMIN_PASSWORD</code>, then sign in once to create the owner account.</li>
            <li>4. Set <code className="rounded bg-navy-50 px-1">COOKIE_SECURE=true</code> when serving over HTTPS.</li>
            <li>5. Build with <code className="rounded bg-navy-50 px-1">npm run build</code> and start with <code className="rounded bg-navy-50 px-1">npm start</code>.</li>
            <li>6. Open <code className="rounded bg-navy-50 px-1">/api/health</code> to verify database connectivity.</li>
          </ol>
          <p className="mt-3 text-[10px] leading-relaxed text-navy-400">
            The full architecture, installation commands, file map, AI methodology and limitations are documented in the
            project README.
          </p>
        </Card>
      </div>
    </div>
  );
}
