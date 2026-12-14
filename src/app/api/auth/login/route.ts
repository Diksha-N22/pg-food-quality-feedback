import { eq } from "drizzle-orm";
import { db } from "@/db";
import { admins, students } from "@/db/schema";
import { createSession, ensureDefaultAdmin, verifyPassword } from "@/lib/auth";
import { errorMessage, loginSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    await ensureDefaultAdmin();
    const parsed = loginSchema.safeParse(await request.json());
    if (!parsed.success) {
      return Response.json({ error: errorMessage(parsed.error) }, { status: 400 });
    }
    const { email, password, role } = parsed.data;

    if (role === "admin") {
      const found = await db.select().from(admins).where(eq(admins.email, email)).limit(1);
      const admin = found[0];
      if (!admin || !verifyPassword(password, admin.passwordHash)) {
        return Response.json({ error: "Invalid owner credentials." }, { status: 401 });
      }
      await createSession(admin.id, "admin");
      return Response.json({ ok: true, role: "admin", name: admin.name });
    }

    const found = await db.select().from(students).where(eq(students.email, email)).limit(1);
    const student = found[0];
    if (!student || !verifyPassword(password, student.passwordHash)) {
      return Response.json({ error: "Invalid email or password." }, { status: 401 });
    }
    await createSession(student.id, "student");
    return Response.json({ ok: true, role: "student", name: student.name });
  } catch (error) {
    return Response.json({ error: errorMessage(error) }, { status: 500 });
  }
}
