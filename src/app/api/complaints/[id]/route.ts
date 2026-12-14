import { eq } from "drizzle-orm";
import { db } from "@/db";
import { complaints } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { complaintUpdateSchema, errorMessage } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Authentication required." }, { status: 401 });
  if (user.role !== "admin") {
    return Response.json({ error: "Only the PG owner can update complaints." }, { status: 403 });
  }

  try {
    const { id } = await context.params;
    const parsed = complaintUpdateSchema.safeParse(await request.json());
    if (!parsed.success) {
      return Response.json({ error: errorMessage(parsed.error) }, { status: 400 });
    }

    const updated = await db
      .update(complaints)
      .set({
        status: parsed.data.status,
        adminNote: parsed.data.adminNote || null,
        updatedAt: new Date(),
      })
      .where(eq(complaints.id, id))
      .returning({ id: complaints.id, status: complaints.status });

    if (updated.length === 0) {
      return Response.json({ error: "Complaint not found." }, { status: 404 });
    }
    return Response.json({ ok: true, complaint: updated[0] });
  } catch (error) {
    return Response.json({ error: errorMessage(error) }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return Response.json({ error: "Only the PG owner can delete complaints." }, { status: 403 });
  }
  const { id } = await context.params;
  await db.delete(complaints).where(eq(complaints.id, id));
  return Response.json({ ok: true });
}
