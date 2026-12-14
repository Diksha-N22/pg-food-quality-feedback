import { requireAdmin } from "@/lib/auth";
import { getAdminAnalytics, getRecentAiLog, resolveRange } from "@/lib/analytics";
import { getModelCard } from "@/lib/ai/nlp";
import { DateRangeFilter } from "@/components/filters";
import { CategoryBarChart, SentimentDoughnut } from "@/components/charts";
import { Badge, Card, EmptyState, Notice, PageHeader, SentimentBadge } from "@/components/ui";
import { CATEGORY_LABELS, formatDateTime, type ComplaintCategory } from "@/lib/validation";

export const dynamic = "force-dynamic";

const PIPELINE = [
  {
    title: "1 · Text normalisation",
    detail: "Lowercase, emoji mapping, punctuation removed, elongated words collapsed, negation words preserved.",
  },
  {
    title: "2 · Feature extraction",
    detail: "Unigrams + bigrams, with negation marking so “not tasty” becomes the feature neg_tasty rather than tasty.",
  },
  {
    title: "3 · Trained classifiers",
    detail: "Multinomial Naive Bayes with Laplace smoothing (α = 1). One model for sentiment (3 classes), one for complaint categories (8 classes).",
  },
  {
    title: "4 · Probabilities stored",
    detail: "Posterior probabilities, confidence and model version are persisted in ai_analysis for every submission and shown in this console.",
  },
];

export default async function AdminInsightsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const range = resolveRange(params.from, params.to);
  const [analytics, log] = await Promise.all([getAdminAnalytics(range), getRecentAiLog(14)]);
  const model = getModelCard();

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Explainable AI"
        title="AI insights & model card"
        description="What the models actually are, how they scored on held-out data, what they produced for your data, and where they fail."
        actions={<DateRangeFilter from={range.from} to={range.to} path="/admin/insights" />}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        {[
          { key: "sentiment", data: model.sentiment, tone: "brand" as const },
          { key: "complaint", data: model.complaint, tone: "navy" as const },
        ].map(({ key, data, tone }) => (
          <Card key={key} className="p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-navy-900">{data.name}</p>
                <p className="mt-0.5 text-[11px] text-navy-400">{data.algorithm}</p>
              </div>
              <Badge tone={tone}>{data.version}</Badge>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-brand-50 p-2.5">
                <p className="text-base font-bold text-brand-700">{(data.metrics.accuracy * 100).toFixed(1)}%</p>
                <p className="text-[9px] uppercase tracking-wider text-brand-700/70">CV accuracy</p>
              </div>
              <div className="rounded-xl bg-navy-50 p-2.5">
                <p className="text-base font-bold text-navy-800">{(data.metrics.macroF1 * 100).toFixed(1)}%</p>
                <p className="text-[9px] uppercase tracking-wider text-navy-400">Macro F1</p>
              </div>
              <div className="rounded-xl bg-navy-50 p-2.5">
                <p className="text-base font-bold text-navy-800">{data.vocabularySize}</p>
                <p className="text-[9px] uppercase tracking-wider text-navy-400">Vocabulary</p>
              </div>
            </div>
            <div className="mt-3 overflow-hidden rounded-lg border border-navy-100">
              <table className="w-full text-left text-[10px]">
                <thead className="bg-navy-50/70 uppercase tracking-wider text-navy-400">
                  <tr>
                    <th className="px-2 py-1.5 font-semibold">Class</th>
                    <th className="px-2 py-1.5 font-semibold">Precision</th>
                    <th className="px-2 py-1.5 font-semibold">Recall</th>
                    <th className="px-2 py-1.5 font-semibold">F1</th>
                    <th className="px-2 py-1.5 font-semibold">Support</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-navy-100 text-navy-600">
                  {data.metrics.perClass.map((row) => (
                    <tr key={row.label}>
                      <td className="px-2 py-1.5 font-medium capitalize">{row.label}</td>
                      <td className="px-2 py-1.5">{row.precision.toFixed(2)}</td>
                      <td className="px-2 py-1.5">{row.recall.toFixed(2)}</td>
                      <td className="px-2 py-1.5">{row.f1.toFixed(2)}</td>
                      <td className="px-2 py-1.5">{row.support}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-[10px] text-navy-400">
              Trained on {data.metrics.trainSize} examples per fold · stratified {data.metrics.folds}-fold
              cross-validation with {data.metrics.validationSize} hold-out predictions.
            </p>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <Card className="p-5">
          <p className="text-sm font-bold text-navy-900">How the analysis pipeline works</p>
          <div className="mt-3 space-y-2">
            {PIPELINE.map((step) => (
              <div key={step.title} className="rounded-xl border border-navy-100 bg-navy-50/40 p-3">
                <p className="text-[11px] font-semibold text-navy-800">{step.title}</p>
                <p className="mt-0.5 text-[10px] leading-relaxed text-navy-500">{step.detail}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[10px] font-semibold uppercase tracking-wider text-navy-400">
            Sentiment confusion matrix (rows = actual, columns = predicted)
          </p>
          <div className="mt-1 overflow-hidden rounded-lg border border-navy-100">
            <table className="w-full text-left text-[10px]">
              <thead className="bg-navy-50/70 uppercase tracking-wider text-navy-400">
                <tr>
                  <th className="px-2 py-1.5 font-semibold">Actual</th>
                  {model.sentiment.labels.map((label) => (
                    <th key={label} className="px-2 py-1.5 font-semibold capitalize">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-100 text-navy-600">
                {Object.entries(model.sentiment.metrics.confusion).map(([actual, row]) => (
                  <tr key={actual}>
                    <td className="px-2 py-1.5 font-medium capitalize">{actual}</td>
                    {model.sentiment.labels.map((label) => (
                      <td key={label} className={`px-2 py-1.5 ${actual === label ? "font-bold text-brand-700" : ""}`}>
                        {row[label]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="p-5">
          <p className="text-sm font-bold text-navy-900">Known limitations & responsible use</p>
          <ul className="mt-2 space-y-2">
            {model.limitations.map((limitation) => (
              <li key={limitation} className="flex gap-2 text-[11px] leading-relaxed text-navy-600">
                <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-amber-100 text-[9px] font-bold text-amber-700">
                  !
                </span>
                {limitation}
              </li>
            ))}
            <li className="flex gap-2 text-[11px] leading-relaxed text-navy-600">
              <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-amber-100 text-[9px] font-bold text-amber-700">
                !
              </span>
              Image category detection uses a colour/texture nearest-centroid heuristic with capped confidence. It is not
              a trained food-recognition CNN and cannot confirm freshness, contamination or safety.
            </li>
          </ul>
          <div className="mt-3">
            <Notice tone="info" title="Retraining">
              Add labelled sentences to <code className="rounded bg-white px-1">src/lib/ai/corpus.ts</code> and restart the
              app. Both models retrain on import and the version string changes, so existing predictions keep their
              original model version in the database.
            </Notice>
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5">
          <p className="text-sm font-bold text-navy-900">Sentiment in this period</p>
          <p className="text-[11px] text-navy-400">{analytics.reviewCount} reviews analysed</p>
          <SentimentDoughnut
            positive={analytics.sentimentCounts.positive}
            negative={analytics.sentimentCounts.negative}
            neutral={analytics.sentimentCounts.neutral}
            height={200}
          />
        </Card>
        <Card className="p-5">
          <p className="text-sm font-bold text-navy-900">Recurring complaint categories</p>
          <p className="text-[11px] text-navy-400">Complaints + negative-review classification</p>
          {analytics.categories.length === 0 ? (
            <EmptyState icon="leaf" title="Nothing recurring" description="No categories detected in this window." />
          ) : (
            <CategoryBarChart
              labels={analytics.categories.slice(0, 6).map((category) => category.label)}
              values={analytics.categories.slice(0, 6).map((category) => category.count)}
              height={220}
            />
          )}
        </Card>
        <Card className="p-5">
          <p className="text-sm font-bold text-navy-900">Repeated words in negative feedback</p>
          <p className="text-[11px] text-navy-400">Term frequency after stop-word removal, min 2 mentions</p>
          {analytics.themes.length === 0 ? (
            <EmptyState icon="search" title="No recurring terms" description="Add more negative feedback to surface themes." />
          ) : (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {analytics.themes.map((theme) => (
                <span
                  key={theme.term}
                  className="rounded-full border border-navy-100 bg-white px-2.5 py-1 text-[11px] font-medium text-navy-600"
                  style={{ fontSize: `${Math.min(15, 10 + theme.count)}px` }}
                >
                  {theme.term} <span className="text-navy-400">×{theme.count}</span>
                </span>
              ))}
            </div>
          )}
          <div className="mt-4 border-t border-navy-100 pt-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-navy-400">Category leaderboard</p>
            <ol className="mt-1 space-y-1 text-[11px] text-navy-600">
              {analytics.categories.slice(0, 4).map((category) => (
                <li key={category.category} className="flex justify-between">
                  <span>{CATEGORY_LABELS[category.category as ComplaintCategory] ?? category.label}</span>
                  <span className="font-semibold text-navy-900">{category.count}</span>
                </li>
              ))}
            </ol>
          </div>
        </Card>
      </div>

      <Card className="p-5">
        <p className="text-sm font-bold text-navy-900">Generated daily & weekly summaries</p>
        <p className="text-[11px] text-navy-400">
          Produced {formatDateTime(analytics.summary.generatedAt)} from the aggregates below. This is data-to-text
          summarisation, not a generative model.
        </p>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <div className="rounded-xl border border-navy-100 bg-navy-50/40 p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-navy-500">Daily</p>
            <ul className="mt-1 space-y-1 text-[11px] leading-relaxed text-navy-600">
              {analytics.summary.daily.map((line) => (
                <li key={line}>• {line}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl border border-brand-100 bg-brand-50/60 p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-brand-700">Weekly</p>
            <ul className="mt-1 space-y-1 text-[11px] leading-relaxed text-brand-900/80">
              {analytics.summary.weekly.map((line) => (
                <li key={line}>• {line}</li>
              ))}
            </ul>
          </div>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          <div className="rounded-xl bg-navy-900 p-3 text-white">
            <p className="text-[10px] uppercase tracking-wider text-navy-300">Week-over-week</p>
            <p className="text-lg font-bold">
              {analytics.overallDelta >= 0 ? "+" : ""}
              {analytics.overallDelta.toFixed(2)}★
            </p>
            <p className="text-[10px] text-navy-300">
              current {analytics.currentAvg.toFixed(2)} · previous {analytics.previousAvg.toFixed(2)}
            </p>
          </div>
          <div className="rounded-xl bg-white p-3 ring-1 ring-navy-100">
            <p className="text-[10px] uppercase tracking-wider text-navy-400">Trend slope</p>
            <p className="text-lg font-bold text-navy-900">{analytics.slope.toFixed(3)}</p>
            <p className="text-[10px] text-navy-400">stars per day (OLS on daily averages)</p>
          </div>
          <div className="rounded-xl bg-white p-3 ring-1 ring-navy-100">
            <p className="text-[10px] uppercase tracking-wider text-navy-400">Model confidence</p>
            <p className="text-lg font-bold text-navy-900">{analytics.averageConfidence.toFixed(0)}%</p>
            <p className="text-[10px] text-navy-400">average sentiment posterior</p>
          </div>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="px-5 py-4">
          <p className="text-sm font-bold text-navy-900">AI audit log</p>
          <p className="text-[11px] text-navy-400">
            The latest rows from the <code className="rounded bg-navy-50 px-1">ai_analysis</code> table — every automated
            decision is traceable.
          </p>
        </div>
        {log.length === 0 ? (
          <div className="px-5 pb-5">
            <EmptyState icon="sparkles" title="No AI runs logged" description="Submit a review to create the first analysis record." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-[11px]">
              <thead className="bg-navy-50/70 text-[10px] uppercase tracking-wider text-navy-400">
                <tr>
                  <th className="px-5 py-2 font-semibold">Type</th>
                  <th className="px-3 py-2 font-semibold">Label</th>
                  <th className="px-3 py-2 font-semibold">Confidence</th>
                  <th className="px-3 py-2 font-semibold">Model version</th>
                  <th className="px-5 py-2 font-semibold">When</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-100 text-navy-600">
                {log.map((entry) => (
                  <tr key={entry.id}>
                    <td className="px-5 py-2 capitalize">{entry.analysisType.replaceAll("_", " ")}</td>
                    <td className="px-3 py-2">
                      {entry.analysisType === "sentiment" ? (
                        <SentimentBadge sentiment={entry.label} />
                      ) : (
                        <span className="font-medium capitalize">{entry.label.replaceAll("_", " ")}</span>
                      )}
                    </td>
                    <td className="px-3 py-2">{Math.round(entry.confidence * 100)}%</td>
                    <td className="px-3 py-2 font-mono text-[10px]">{entry.modelVersion}</td>
                    <td className="px-5 py-2 text-[10px] text-navy-400">{formatDateTime(entry.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
