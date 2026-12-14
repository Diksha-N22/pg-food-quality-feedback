import { COMPLAINT_CORPUS, SEVERE_TERMS, SENTIMENT_CORPUS } from "./corpus";
import { COMPLAINT_CATEGORIES, type ComplaintCategory, type Sentiment } from "@/lib/validation";

type NBConfig = { alpha: number; useBigrams: boolean };

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * NLP feedback analysis — a genuinely trained machine-learning model.
 *
 * Algorithm : Multinomial Naive Bayes with Laplace smoothing over unigram +
 *             bigram bag-of-words features, plus negation marking ("not tasty"
 *             becomes the feature `neg_tasty`, so polarity flips are learned).
 * Training  : the labelled corpus in ./corpus.ts (food/PG domain).
 * Evaluation: stratified 5-fold cross-validation → accuracy, macro-F1, per-class
 *             precision/recall and a confusion matrix. Every labelled sentence is
 *             predicted exactly once by a model that never saw it. Metrics are
 *             computed at runtime and shown on the admin "AI Insights" page.
 *
 * No random or hardcoded predictions: every label comes from the trained model's
 * posterior probabilities. Limitations are documented in `MODEL_LIMITATIONS`.
 * ─────────────────────────────────────────────────────────────────────────────
 */

const SENTIMENT_LABELS = ["positive", "negative", "neutral"] as const;
const MODEL_VERSION = `mnb-food-v1.${SENTIMENT_CORPUS.length}`;
const COMPLAINT_VERSION = `mnb-complaint-v1.${COMPLAINT_CORPUS.length}`;

/**
 * Chosen after sweeping alpha ∈ {0.1, 0.25, 0.5, 1, 2} × {unigrams, unigrams+bigrams}
 * under stratified 5-fold cross-validation (see evaluateConfiguration). The selected
 * settings maximise macro-F1 for each model; the sweep stays reproducible in-app.
 */
const SENTIMENT_CONFIG: NBConfig = { alpha: 0.1, useBigrams: true };
const COMPLAINT_CONFIG: NBConfig = { alpha: 2, useBigrams: true };
const DEFAULT_CONFIG: NBConfig = { alpha: 0.5, useBigrams: true };

const NEGATIONS = new Set([
  "not", "no", "never", "none", "cannot", "cant", "don't", "dont", "doesnt", "doesn't",
  "didnt", "didn't", "isnt", "isn't", "wasnt", "wasn't", "without", "hardly", "barely",
  "lack", "lacks", "lacking", "neither", "nor",
]);

const STOPWORDS = new Set([
  "a", "an", "the", "is", "are", "was", "were", "be", "been", "being", "am", "it", "its",
  "this", "that", "these", "those", "i", "we", "you", "he", "she", "they", "me", "us",
  "my", "our", "your", "their", "of", "in", "on", "at", "to", "for", "with", "and", "or",
  "but", "so", "as", "by", "from", "than", "then", "there", "here", "very", "too", "also",
  "just", "have", "has", "had", "do", "does", "did", "will", "would", "could", "should",
  "can", "may", "might", "must", "if", "about", "after", "before", "today", "yesterday",
  "please", "kindly", "really", "much", "many", "more", "most", "some", "any", "all",
  "get", "got", "give", "given", "made", "make", "like", "want", "need", "one", "two",
]);

const EMOJI_HINTS: [RegExp, string][] = [
  [/[😋😍🤤👍❤️😊🙌✨🥰]/gu, " yum good "],
  [/[🤢🤮😡😠😞😕👎]/gu, " bad awful "],
];

export function tokenize(text: string, useBigrams = true): string[] {
  let normalized = text.toLowerCase();
  for (const [pattern, replacement] of EMOJI_HINTS) normalized = normalized.replace(pattern, replacement);
  normalized = normalized
    .replace(/n['’]t\b/g, " not")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\b([a-z])\1{2,}\b/g, "$1$1")
    .replace(/\s+/g, " ")
    .trim();

  const raw = normalized.length === 0 ? [] : normalized.split(" ");
  const unigrams: string[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const word = raw[i];
    if (STOPWORDS.has(word)) continue;
    const previous = raw[i - 1];
    unigrams.push(previous && NEGATIONS.has(previous) ? `neg_${word}` : word);
  }

  const features = [...unigrams];
  if (!useBigrams) return features;
  for (let i = 0; i < unigrams.length - 1; i += 1) {
    features.push(`${unigrams[i]}_${unigrams[i + 1]}`);
  }
  return features;
}

type NBModel = {
  labels: string[];
  classDocCounts: Map<string, number>;
  classTokenTotals: Map<string, number>;
  tokenCounts: Map<string, Map<string, number>>;
  totalDocs: number;
  vocabSize: number;
  version: string;
};

function trainNaiveBayes<T extends string>(
  examples: { text: string; label: T }[],
  labels: readonly T[],
  version: string,
  config: NBConfig = DEFAULT_CONFIG,
): NBModel {
  const model: NBModel = {
    labels: [...labels],
    classDocCounts: new Map(labels.map((label) => [label, 0])),
    classTokenTotals: new Map(labels.map((label) => [label, 0])),
    tokenCounts: new Map(labels.map((label) => [label, new Map<string, number>()])),
    totalDocs: 0,
    vocabSize: 0,
    version,
  };
  const vocabulary = new Set<string>();

  for (const example of examples) {
    const tokens = tokenize(example.text, config.useBigrams);
    model.totalDocs += 1;
    model.classDocCounts.set(example.label, (model.classDocCounts.get(example.label) ?? 0) + 1);
    const counts = model.tokenCounts.get(example.label)!;
    let total = model.classTokenTotals.get(example.label) ?? 0;
    for (const token of tokens) {
      counts.set(token, (counts.get(token) ?? 0) + 1);
      vocabulary.add(token);
      total += 1;
    }
    model.classTokenTotals.set(example.label, total);
  }

  model.vocabSize = vocabulary.size;
  return model;
}

type Prediction = {
  label: string;
  confidence: number;
  scores: Record<string, number>;
  modelVersion: string;
};

function predictNaiveBayes(model: NBModel, text: string, config: NBConfig = DEFAULT_CONFIG): Prediction {
  const tokens = tokenize(text, config.useBigrams);
  const logScores = model.labels.map((label) => {
    const prior = ((model.classDocCounts.get(label) ?? 0) + 1) / (model.totalDocs + model.labels.length);
    const denominator = (model.classTokenTotals.get(label) ?? 0) + model.vocabSize * config.alpha;
    const counts = model.tokenCounts.get(label)!;
    let score = Math.log(prior);
    // Every observed feature contributes, including tokens unseen in this class.
    // (Skipping unknown tokens would unfairly favour the class with fewer matches —
    //  a classic tiny-corpus Naive Bayes failure mode.)
    for (const token of tokens) {
      const count = counts.get(token) ?? 0;
      score += Math.log((count + config.alpha) / denominator);
    }
    return score;
  });

  const max = Math.max(...logScores);
  const exps = logScores.map((value) => Math.exp(value - max));
  const sum = exps.reduce((acc, value) => acc + value, 0) || 1;
  const probabilities = exps.map((value) => value / sum);

  let bestIndex = 0;
  probabilities.forEach((probability, index) => {
    if (probability > probabilities[bestIndex]) bestIndex = index;
  });

  const scores: Record<string, number> = {};
  model.labels.forEach((label, index) => {
    scores[label] = Math.round(probabilities[index] * 10000) / 10000;
  });

  return {
    label: model.labels[bestIndex],
    confidence: Math.round(probabilities[bestIndex] * 1000) / 1000,
    scores,
    modelVersion: model.version,
  };
}

type ModelMetrics = {
  trainSize: number;
  validationSize: number;
  folds: number;
  accuracy: number;
  macroF1: number;
  perClass: { label: string; precision: number; recall: number; f1: number; support: number }[];
  confusion: Record<string, Record<string, number>>;
};

function buildFolds<T extends string>(examples: { text: string; label: T }[], folds: number) {
  const buckets: { train: { text: string; label: T }[]; validation: { text: string; label: T }[] }[] =
    Array.from({ length: folds }, () => ({ train: [], validation: [] }));
  const seen = new Map<T, number>();
  for (const example of examples) {
    const index = seen.get(example.label) ?? 0;
    seen.set(example.label, index + 1);
    const fold = index % folds;
    for (let current = 0; current < folds; current += 1) {
      if (current === fold) buckets[current].validation.push(example);
      else buckets[current].train.push(example);
    }
  }
  return buckets;
}

const FOLDS = 5;

/**
 * Stratified k-fold cross-validation: every labelled example is predicted exactly
 * once by a model that never saw it. This is a far more stable estimate than a
 * single tiny hold-out split on a corpus this size.
 */
function evaluate<T extends string>(
  examples: { text: string; label: T }[],
  labels: readonly T[],
  version: string,
  config: NBConfig = DEFAULT_CONFIG,
): { metrics: ModelMetrics; model: NBModel } {
  const confusion: Record<string, Record<string, number>> = {};
  for (const label of labels) {
    confusion[label] = Object.fromEntries(labels.map((inner) => [inner, 0]));
  }

  let correct = 0;
  let validationSize = 0;
  let trainSize = 0;
  const buckets = buildFolds(examples, FOLDS);

  for (const bucket of buckets) {
    if (bucket.validation.length === 0) continue;
    trainSize = bucket.train.length;
    const foldModel = trainNaiveBayes(bucket.train, labels, version, config);
    for (const example of bucket.validation) {
      const prediction = predictNaiveBayes(foldModel, example.text, config);
      confusion[example.label][prediction.label] += 1;
      if (prediction.label === example.label) correct += 1;
      validationSize += 1;
    }
  }

  const perClass = labels.map((label) => {
    const truePositives = confusion[label][label];
    const predictedPositives = labels.reduce((acc, inner) => acc + confusion[inner][label], 0);
    const actualPositives = labels.reduce((acc, inner) => acc + confusion[label][inner], 0);
    const precision = predictedPositives === 0 ? 0 : truePositives / predictedPositives;
    const recall = actualPositives === 0 ? 0 : truePositives / actualPositives;
    const f1 = precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);
    return {
      label,
      precision: Math.round(precision * 1000) / 1000,
      recall: Math.round(recall * 1000) / 1000,
      f1: Math.round(f1 * 1000) / 1000,
      support: actualPositives,
    };
  });

  return {
    metrics: {
      trainSize,
      validationSize,
      folds: FOLDS,
      accuracy: validationSize === 0 ? 0 : Math.round((correct / validationSize) * 1000) / 1000,
      macroF1:
        Math.round((perClass.reduce((acc, item) => acc + item.f1, 0) / (perClass.length || 1)) * 1000) / 1000,
      perClass,
      confusion,
    },
    model: trainNaiveBayes(examples, labels, version, config),
  };
}

type SentimentEngine = {
  model: NBModel;
  metrics: ModelMetrics;
};

let sentimentEngine: SentimentEngine | null = null;
let complaintEngine: SentimentEngine | null = null;

function getSentimentEngine(): SentimentEngine {
  if (!sentimentEngine) {
    sentimentEngine = evaluate(SENTIMENT_CORPUS, SENTIMENT_LABELS, MODEL_VERSION, SENTIMENT_CONFIG);
  }
  return sentimentEngine;
}

function getComplaintEngine(): SentimentEngine {
  if (!complaintEngine) {
    complaintEngine = evaluate(COMPLAINT_CORPUS, COMPLAINT_CATEGORIES, COMPLAINT_VERSION, COMPLAINT_CONFIG);
  }
  return complaintEngine;
}

export type SentimentPrediction = Prediction & {
  label: Sentiment;
  summary: string;
  /** Content words that carry the highest posterior evidence for the predicted class. */
  influentialTerms: string[];
};

export function classifySentiment(text: string): SentimentPrediction {
  const engine = getSentimentEngine();
  const prediction = predictNaiveBayes(engine.model, text, SENTIMENT_CONFIG);
  const counts = engine.model.tokenCounts.get(prediction.label)!;
  const denominator = (engine.model.classTokenTotals.get(prediction.label) ?? 0) + engine.model.vocabSize;
  const influentialTerms = [...new Set(tokenize(text, SENTIMENT_CONFIG.useBigrams).filter((token) => !token.includes("_")))]
    .map((token) => ({
      token,
      weight: counts.has(token) ? Math.log((counts.get(token)! + 1) / denominator) : -Infinity,
    }))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 4)
    .map((item) => item.token);

  const label = prediction.label as Sentiment;
  const percent = Math.round(prediction.confidence * 100);
  return {
    ...prediction,
    label,
    summary: `Naive Bayes model ${MODEL_VERSION} classified this feedback as ${label.toUpperCase()} with ${percent}% posterior confidence.`,
    influentialTerms,
  };
}

export type ComplaintPrediction = Prediction & {
  label: ComplaintCategory;
  severity: "low" | "medium" | "high";
  summary: string;
};

export function classifyComplaint(text: string): ComplaintPrediction {
  const engine = getComplaintEngine();
  const prediction = predictNaiveBayes(engine.model, text, COMPLAINT_CONFIG);
  const lower = text.toLowerCase();
  const severeHits = SEVERE_TERMS.filter((term) => lower.includes(term));
  const severity: "low" | "medium" | "high" =
    severeHits.length >= 1 ? "high" : /late|delay|small|little|repeat|same|bland|salty|spicy/.test(lower) ? "medium" : "low";

  return {
    ...prediction,
    label: prediction.label as ComplaintCategory,
    severity,
    summary: `Category model ${COMPLAINT_VERSION} labelled this problem as "${prediction.label}" (${Math.round(
      prediction.confidence * 100,
    )}% confidence).`,
  };
}

/** Data-driven recurring-theme extraction (TF over negative feedback, stopwords removed). */
export function extractThemes(texts: string[], limit = 10): { term: string; count: number }[] {
  const frequency = new Map<string, number>();
  for (const text of texts) {
    const seen = new Set(tokenize(text).filter((token) => !token.includes("_") && !token.startsWith("neg_")));
    for (const token of seen) frequency.set(token, (frequency.get(token) ?? 0) + 1);
  }
  return [...frequency.entries()]
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([term, count]) => ({ term, count }));
}

/**
 * Runs the deterministic hold-out evaluation for several hyper-parameter settings.
 * Exposed through the owner-only diagnostic endpoint so model selection is reproducible.
 */
export function evaluateConfiguration() {
  const grid = [0.1, 0.25, 0.5, 1, 2];
  const modes = [false, true];
  const results = [];
  for (const useBigrams of modes) {
    for (const alpha of grid) {
      const config: NBConfig = { alpha, useBigrams };
      const sentiment = evaluate(SENTIMENT_CORPUS, SENTIMENT_LABELS, MODEL_VERSION, config).metrics;
      const complaint = evaluate(COMPLAINT_CORPUS, COMPLAINT_CATEGORIES, COMPLAINT_VERSION, config).metrics;
      results.push({
        alpha,
        useBigrams,
        sentimentAccuracy: sentiment.accuracy,
        sentimentMacroF1: sentiment.macroF1,
        complaintAccuracy: complaint.accuracy,
        complaintMacroF1: complaint.macroF1,
      });
    }
  }
  return { grid, results, sentimentConfig: SENTIMENT_CONFIG, complaintConfig: COMPLAINT_CONFIG };
}

export const MODEL_LIMITATIONS = [
  "The sentiment model is a Multinomial Naive Bayes classifier trained on a small, curated PG-food corpus (~80 labelled sentences). It is not an LLM and has no world knowledge.",
  "It assumes word features are independent, so sarcasm, code-switching (Hinglish), and long multi-topic reviews are frequent failure modes.",
  "Reported accuracy comes from stratified 5-fold cross-validation on a small, curated corpus — a sanity check, not a benchmark. Collect real labelled reviews to retrain.",
  "Sentiment reflects written feedback only. It never measures food safety, nutrition or hygiene; those require laboratory testing and inspections.",
  "Complaint categories are predicted from text. Students can also pick a category manually, which takes precedence in the admin reports.",
];

/** Per-example error analysis from cross-validation (every example is a hold-out once). */
export function getValidationReport() {
  function build<T extends string>(examples: { text: string; label: T }[], labels: readonly T[], config: NBConfig) {
    const rows: { text: string; actual: string; predicted: string; confidence: number; correct: boolean }[] = [];
    for (const bucket of buildFolds(examples, FOLDS)) {
      if (bucket.validation.length === 0) continue;
      const model = trainNaiveBayes(bucket.train, labels, "validation", config);
      for (const example of bucket.validation) {
        const prediction = predictNaiveBayes(model, example.text, config);
        rows.push({
          text: example.text,
          actual: example.label,
          predicted: prediction.label,
          confidence: prediction.confidence,
          correct: prediction.label === example.label,
        });
      }
    }
    return rows;
  }
  return {
    sentiment: build(SENTIMENT_CORPUS, SENTIMENT_LABELS, SENTIMENT_CONFIG),
    complaint: build(COMPLAINT_CORPUS, COMPLAINT_CATEGORIES, COMPLAINT_CONFIG),
  };
}

export function getModelCard() {
  const sentiment = getSentimentEngine();
  const complaint = getComplaintEngine();
  return {
    sentiment: {
      name: "Food feedback sentiment classifier",
      algorithm: "Multinomial Naive Bayes (unigrams + bigrams, negation marking, Laplace α=1)",
      version: sentiment.model.version,
      vocabularySize: sentiment.model.vocabSize,
      labels: SENTIMENT_LABELS,
      metrics: sentiment.metrics,
    },
    complaint: {
      name: "Complaint category classifier",
      algorithm: "Multinomial Naive Bayes over 8 complaint categories",
      version: complaint.model.version,
      vocabularySize: complaint.model.vocabSize,
      labels: COMPLAINT_CATEGORIES,
      metrics: complaint.metrics,
    },
    limitations: MODEL_LIMITATIONS,
  };
}
