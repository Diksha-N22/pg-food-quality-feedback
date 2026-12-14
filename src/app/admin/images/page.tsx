import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getAdminAnalytics, resolveRange } from "@/lib/analytics";
import { DateRangeFilter } from "@/components/filters";
import { Badge, Card, EmptyState, Meter, Notice, PageHeader } from "@/components/ui";
import { FLAG_LABELS } from "@/lib/ai/vision";
import { formatDate } from "@/lib/validation";

export const dynamic = "force-dynamic";

export default async function AdminImagesPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; flagged?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const range = resolveRange(params.from, params.to);
  const analytics = await getAdminAnalytics(range);
  const flaggedOnly = params.flagged === "1";
  const images = flaggedOnly ? analytics.images.filter((image) => image.flagged) : analytics.images;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Computer vision"
        title="Food photo quality checks"
        description="Every uploaded photograph is re-encoded, stripped of metadata and measured for brightness, focus, colourfulness and palette. Flagged photos need your eyes, not a verdict from the model."
        actions={
          <div className="flex flex-col items-start gap-2 sm:items-end">
            <DateRangeFilter from={range.from} to={range.to} path="/admin/images" extra={{ flagged: params.flagged }} />
            <Link
              href={`/admin/images?from=${range.from}&to=${range.to}${flaggedOnly ? "" : "&flagged=1"}`}
              className={`rounded-lg border px-2.5 py-1.5 text-[10px] font-semibold ${
                flaggedOnly ? "border-amber-300 bg-amber-50 text-amber-800" : "border-navy-200 bg-white text-navy-600"
              }`}
            >
              {flaggedOnly ? "Showing flagged only" : "Show flagged only"}
            </Link>
          </div>
        }
      />

      <Notice tone="warning" title="Important limitation">
        These checks describe image quality — not food quality. Brightness and sharpness cannot detect spoilage, bacterial
        contamination, adulteration, undercooking or hygiene. A photo that passes every check may still be unsafe, and a
        flagged photo may simply be poorly lit. Always inspect manually and follow local food-safety practice.
      </Notice>

      <div className="grid gap-3 sm:grid-cols-4">
        <Card className="p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-navy-400">Photos in period</p>
          <p className="text-xl font-bold text-navy-900">{analytics.imageCount}</p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-navy-400">Flagged for inspection</p>
          <p className="text-xl font-bold text-amber-600">{analytics.flaggedImageCount}</p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-navy-400">Average quality score</p>
          <p className="text-xl font-bold text-brand-700">
            {analytics.images.length > 0
              ? Math.round(analytics.images.reduce((acc, image) => acc + image.qualityScore, 0) / analytics.images.length)
              : "—"}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-navy-400">Vision model</p>
          <p className="text-sm font-bold text-navy-900">cv-color-texture</p>
          <p className="text-[10px] text-navy-400">Deterministic · no pretrained CNN</p>
        </Card>
      </div>

      {images.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon="camera"
            title={flaggedOnly ? "No photos flagged in this window" : "No photos uploaded yet"}
            description="Students can attach a JPG, PNG or WEBP photograph while reviewing a meal. The stored version is re-encoded without metadata and only visible to the owner and the student who uploaded it."
          />
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {images.map((image) => (
            <Card key={image.id} className="overflow-hidden">
              <a href={`/api/images/${image.id}?size=full`} target="_blank" rel="noreferrer" className="block">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/images/${image.id}`} alt={`Meal photo from ${image.studentName}`} className="h-40 w-full object-cover" />
              </a>
              <div className="space-y-2 p-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge tone={image.flagged ? "amber" : "brand"}>{image.flagged ? "Needs inspection" : "Technically clear"}</Badge>
                  <Badge tone="navy" className="capitalize">{image.mealType}</Badge>
                  {image.isDemo ? <Badge tone="slate">sample</Badge> : null}
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-navy-800">{image.studentName}</p>
                  <p className="text-[10px] text-navy-400">{formatDate(image.reviewDate)}</p>
                </div>

                <div className="flex items-center justify-between text-[10px] text-navy-500">
                  <span>Quality score</span>
                  <span className="font-semibold text-navy-800">{image.qualityScore}/100</span>
                </div>
                <Meter value={image.qualityScore} tone={image.qualityScore < 55 ? "red" : image.qualityScore < 75 ? "amber" : "brand"} />

                <dl className="grid grid-cols-3 gap-1 text-center text-[10px]">
                  <div className="rounded-lg bg-navy-50/70 py-1">
                    <dt className="text-navy-400">Brightness</dt>
                    <dd className="font-semibold text-navy-800">{image.brightness}</dd>
                  </div>
                  <div className="rounded-lg bg-navy-50/70 py-1">
                    <dt className="text-navy-400">Sharpness</dt>
                    <dd className="font-semibold text-navy-800">{image.sharpness}</dd>
                  </div>
                  <div className="rounded-lg bg-navy-50/70 py-1">
                    <dt className="text-navy-400">Colour</dt>
                    <dd className="font-semibold text-navy-800">{image.colorfulness}</dd>
                  </div>
                </dl>

                <div>
                  <p className="text-[10px] text-navy-400">
                    Category guess:{" "}
                    <span className="font-semibold capitalize text-navy-700">
                      {image.detectedCategory.replaceAll("_", " ")}
                    </span>{" "}
                    ({Math.round(image.categoryConfidence * 100)}% exp.)
                  </p>
                  <div className="mt-1 flex gap-1">
                    {image.dominantColors.map((color) => (
                      <span key={color} className="h-3 w-3 rounded-full ring-1 ring-black/5" style={{ backgroundColor: color }} />
                    ))}
                  </div>
                </div>

                {image.flags.length > 0 ? (
                  <div className="flex flex-wrap gap-1">
                    {image.flags.map((flag) => (
                      <Badge key={flag} tone="slate">
                        {FLAG_LABELS[flag] ?? flag}
                      </Badge>
                    ))}
                  </div>
                ) : null}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
