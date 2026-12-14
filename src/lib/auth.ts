import { randomBytes, scryptSync, timingSafeEqual, createHash } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { admins, sessions, students, type Admin, type Student } from "@/db/schema";

export const SESSION_COOKIE = "messpulse_session";
const SESSION_TTL_DAYS = 7;

/** scrypt password hashing — `scrypt$<salt>$<hash>` (no external native deps). */
export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  try {
    const [scheme, salt, hash] = stored.split("$");
    if (scheme !== "scrypt" || !salt || !hash) return false;
    const expected = Buffer.from(hash, "hex");
    const actual = scryptSync(password, salt, expected.length);
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(userId: string, role: "student" | "admin") {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);
  await db.insert(sessions).values({ id: hashToken(token), userId, role, expiresAt });
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    // The sandbox preview is served over http; enable `secure` behind TLS in production.
    secure: process.env.NODE_ENV === "production" && process.env.COOKIE_SECURE === "true",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    await db.delete(sessions).where(eq(sessions.id, hashToken(token)));
  }
  store.delete(SESSION_COOKIE);
}

export type CurrentStudent = { role: "student"; student: Student };
export type CurrentAdmin = { role: "admin"; admin: Admin };
export type CurrentUser = CurrentStudent | CurrentAdmin;

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const rows = await db
    .select()
    .from(sessions)
    .where(and(eq(sessions.id, hashToken(token)), gt(sessions.expiresAt, new Date())))
    .limit(1);
  const session = rows[0];
  if (!session) return null;

  if (session.role === "student") {
    const found = await db.select().from(students).where(eq(students.id, session.userId)).limit(1);
    if (!found[0]) return null;
    return { role: "student", student: found[0] };
  }

  if (session.role === "admin") {
    const found = await db.select().from(admins).where(eq(admins.id, session.userId)).limit(1);
    if (!found[0]) return null;
    return { role: "admin", admin: found[0] };
  }

  return null;
}

/** Page-level guard: sends unauthenticated students to the login screen. */
export async function requireStudent(nextPath = "/student"): Promise<CurrentStudent> {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?role=student&next=${encodeURIComponent(nextPath)}`);
  if (user.role !== "student") redirect("/admin");
  return user;
}

/** Page-level guard: admin-only areas. */
export async function requireAdmin(): Promise<CurrentAdmin> {
  const user = await getCurrentUser();
  if (!user) redirect("/login?role=admin&next=%2Fadmin");
  if (user.role !== "admin") redirect("/student");
  return user;
}

export const DEFAULT_ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? "admin@messpulse.pg";
export const DEFAULT_ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? "Admin@12345";

/** Idempotently ensures the owner account exists (safe to call on login/seed). */
export async function ensureDefaultAdmin(): Promise<void> {
  const existing = await db.select({ id: admins.id }).from(admins).limit(1);
  if (existing.length > 0) return;
  await db
    .insert(admins)
    .values({
      name: "PG Owner",
      email: DEFAULT_ADMIN_EMAIL.toLowerCase(),
      passwordHash: hashPassword(DEFAULT_ADMIN_PASSWORD),
      role: "owner",
    })
    .onConflictDoNothing();
}
