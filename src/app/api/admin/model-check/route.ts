import { getCurrentUser } from "@/lib/auth";
import { classifyComplaint, classifySentiment, evaluateConfiguration, getModelCard, getValidationReport, tokenize } from "@/lib/ai/nlp";

export const dynamic = "force-dynamic";

/**
 * Owner-only diagnostic endpoint: runs the live models against a fixed set of probe
 * sentences so the behaviour (and failure modes) can be inspected in-browser.
 */
const PROBES = [
  "The food was delicious and the roti was served hot and fresh",
  "The dal was watery and had no flavour, roti was cold and the plate was dirty",
  "The food was okay, nothing special today",
  "There was a hair in the rice and the utensils were dirty",
  "Portions are too small, I am still hungry after lunch",
  "Actually the meal was not bad at all, quite tasty",
];

export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return Response.json({ error: "Owner access required." }, { status: 403 });
  }

  const model = getModelCard();
  const probes = PROBES.map((text) => {
    const sentiment = classifySentiment(text);
    const complaint = classifyComplaint(text);
    return {
      text,
      tokens: tokenize(text).slice(0, 14),
      sentiment: { label: sentiment.label, confidence: sentiment.confidence, scores: sentiment.scores },
      complaint: { label: complaint.label, confidence: complaint.confidence, severity: complaint.severity },
    };
  });

  return Response.json({ model, probes, configuration: evaluateConfiguration(), validation: getValidationReport() });
}
