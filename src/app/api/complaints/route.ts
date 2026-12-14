import { db } from "@/db";
import { aiAnalysis, complaints } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { listComplaints } from "@/lib/analytics";
import { classifyComplaint } from "@/lib/ai/nlp";
import { complaintSchema, errorMessage } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Please sign in to report a problem." }, { status: 401 });
  if (user.role !== "student") {
    return Response.json({ error: "Only student accounts can file complaints." }, { status: 403 });
  }

  try {
    const parsed = complaintSchema.safeParse(await request.json());
    if (!parsed.success) {
      return Response.json({ error: errorMessage(parsed.error) }, { status: 400 });
    }
    const { category, description, severity, reviewId } = parsed.data;
    const ai = classifyComplaint(description);

    const inserted = await db
      .insert(complaints)
      .values({
        studentId: user.student.id,
        reviewId: reviewId ?? null,
        category,
        description,
        severity: severity === "low" ? ai.severity : severity,
        status: "open",
      })
      .returning({ id: complaints.id });

    await db.insert(aiAnalysis).values({
      reviewId: reviewId ?? null,
      complaintId: inserted[0].id,
      analysisType: "complaint_triage",
      label: ai.label,
      confidence: ai.confidence,
      scores: ai.scores,
      modelVersion: ai.modelVersion,
      summary: ai.summary,
    });

    return Response.json({ ok: true, id: inserted[0].id, ai: { category: ai.label, confidence: ai.confidence } }, { status: 201 });
  } catch (error) {
    return Response.json({ error: errorMessage(error) }, { status: 500 });
  }
}

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Authentication required." }, { status: 401 });

  const url = new URL(request.url);
  const rows = await listComplaints({
    status: url.searchParams.get("status") ?? undefined,
    studentId: user.role === "student" ? user.student.id : url.searchParams.get("studentId") ?? undefined,
  });

  return Response.json({ rows, total: rows.length });
}
