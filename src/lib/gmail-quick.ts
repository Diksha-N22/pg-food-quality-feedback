import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { admins, students } from "@/db/schema";
import { createSession, hashPassword } from "@/lib/auth";
import { getGoogleConfig } from "@/lib/google";
import { errorMessage } from "@/lib/validation";

/**
 * Instant Gmail access (no OAuth credentials required).
 *
 * Real "Continue with Google" needs a Google OAuth Client ID that only the PG
 * administration can create (origins are validated by Google). Until that is
 * configured, this endpoint lets a student enter their Gmail address and start
 * collecting feedback immediately.
 *
 * Safety rules:
 *  - it can only ever create/sign in a **student** account, never the owner;
 *  - if an address belongs to an admin, it is refused (no privilege escalation);
 *  - it is automatically disabled as soon as GOOGLE_CLIENT_ID is configured, and can
 *    be hard-disabled with DEMO_SIGNIN=off for a production deployment;
 *  - requests are throttled per IP;
 *  - accounts are marked auth_provider='gmail_quick' so the owner can see which
 *    students were created without a verified mailbox.
 *
 * This is explicitly labelled "demo mode" in the UI: it proves the email format but
 * not the mailbox ownership. Configure real Google OAuth before handling real users.
 */

const WINDOW_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 15;
const attempts = new Map<string, { count: number; resetAt: number }>();

function throttle(key: string): boolean {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || entry.resetAt < now) {
    attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return true;
  }
  entry.count += 1;
  return entry.count <= MAX_ATTEMPTS;
}

export function isQuickGmailSignInEnabled(): boolean {
  const flag = (process.env.DEMO_SIGNIN ?? "").trim().toLowerCase();
  if (["off", "false", "0", "disabled"].includes(flag)) return false;
  return !getGoogleConfig().enabled;
}

function displayNameFromEmail(email: string): string {
  const local = email.split("@")[0] ?? "Student";
  return local
    .replace(/[._-]+/g, " ")
    .replace(/\d+/g, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ")
    .slice(0, 60) || "Student";
}

export async function handleQuickGmailSignIn(request: Request) {
  if (!isQuickGmailSignInEnabled()) {
    return Response.json(
      {
        error:
          "Instant Gmail access is switched off on this deployment. Sign in with email and password, or use the Google button if it is shown.",
      },
      { status: 403 },
    );
  }

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "local";
  if (!throttle(ip)) {
    return Response.json({ error: "Too many sign-in attempts. Please wait a few minutes." }, { status: 429 });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as { email?: unknown };
    const email = String(body.email ?? "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 120) {
      return Response.json({ error: "Enter a valid email address, for example you@gmail.com." }, { status: 400 });
    }

    const existingAdmin = await db.select({ id: admins.id }).from(admins).where(eq(admins.email, email)).limit(1);
    if (existingAdmin.length > 0) {
      return Response.json(
        {
          error:
            "That address is the PG owner account. Sign in with the owner password, or configure Google OAuth for owner access.",
        },
        { status: 403 },
      );
    }

    const existing = await db.select().from(students).where(eq(students.email, email)).limit(1);
    if (existing[0]) {
      await createSession(existing[0].id, "student");
      return Response.json({
        ok: true,
        role: "student",
        name: existing[0].name,
        email,
        created: false,
        mode: "quick",
      });
    }

    const created = await db
      .insert(students)
      .values({
        name: displayNameFromEmail(email),
        email,
        // Unusable random password: this account signs in through instant access or
        // Google. It can never be guessed, so the mailbox holder stays in control.
        passwordHash: hashPassword(randomBytes(32).toString("hex")),
        authProvider: "gmail_quick",
      })
      .returning();

    await createSession(created[0].id, "student");
    return Response.json(
      {
        ok: true,
        role: "student",
        name: created[0].name,
        email,
        created: true,
        mode: "quick",
      },
      { status: 201 },
    );
  } catch (error) {
    return Response.json({ error: errorMessage(error) }, { status: 500 });
  }
}
