import { eq } from "drizzle-orm";
import { db } from "@/db";
import { admins, students } from "@/db/schema";
import { createSession, hashPassword } from "@/lib/auth";
import { errorMessage, registerSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json({ error: errorMessage(parsed.error) }, { status: 400 });
    }

    const { name, email, password, roomNo, phone } = parsed.data;
    const existing = await db.select({ id: students.id }).from(students).where(eq(students.email, email));
    const existingAdmin = await db.select({ id: admins.id }).from(admins).where(eq(admins.email, email));

    if (existing.length > 0 || existingAdmin.length > 0) {
      return Response.json({ error: "An account with this email already exists." }, { status: 409 });
    }

    const inserted = await db
      .insert(students)
      .values({
        name,
        email,
        passwordHash: hashPassword(password),
        roomNo: roomNo || null,
        phone: phone || null,
      })
      .returning({ id: students.id });

    await createSession(inserted[0].id, "student");
    return Response.json({ ok: true, role: "student" }, { status: 201 });
  } catch (error) {
    return Response.json({ error: errorMessage(error) }, { status: 500 });
  }
}
