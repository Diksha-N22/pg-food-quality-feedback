import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { admins, students } from "@/db/schema";
import { createSession, hashPassword } from "@/lib/auth";
import { errorMessage } from "@/lib/validation";

/**
 * "Continue with Google" support.
 *
 * Uses Google Identity Services (the ID-token / One Tap flow), which only needs a
 * public OAuth **Client ID** — no server secret and no redirect URI is involved.
 * The ID token is verified server-side against Google's tokeninfo endpoint, which
 * checks the signature, issuer and expiry. We additionally pin the audience to our
 * own client ID so a token minted for another site cannot be replayed here.
 *
 * Enable it by setting:
 *   GOOGLE_CLIENT_ID=xxxxxxxx.apps.googleusercontent.com
 *   GOOGLE_OWNER_EMAIL=owner@gmail.com   (optional: grants this address owner access)
 *
 * Without these variables the account picker is unavailable and students use email
 * + password (a Gmail address works there too).
 */

export function getGoogleConfig() {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim() ?? "";
  return { enabled: clientId.length > 0, clientId };
}

type GoogleProfile = { email: string; name: string; picture: string; sub: string };

export async function verifyGoogleIdToken(credential: string): Promise<GoogleProfile> {
  const { enabled, clientId } = getGoogleConfig();
  if (!enabled) throw new Error("Google sign-in is not enabled on this deployment.");

  let payload: Record<string, unknown>;
  try {
    const response = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`,
      { cache: "no-store", signal: AbortSignal.timeout(10_000) },
    );
    if (!response.ok) throw new Error("invalid");
    payload = (await response.json()) as Record<string, unknown>;
  } catch {
    throw new Error("Google could not verify that sign-in attempt. Please try again.");
  }

  const aud = String(payload.aud ?? "");
  if (aud !== clientId) throw new Error("This Google sign-in was issued for a different application.");

  const issuer = String(payload.iss ?? "");
  if (!["accounts.google.com", "https://accounts.google.com"].includes(issuer)) {
    throw new Error("Unexpected Google token issuer.");
  }

  const verified = payload.email_verified === true || String(payload.email_verified) === "true";
  const email = String(payload.email ?? "").trim().toLowerCase();
  if (!email || !verified) throw new Error("Your Google email address is not verified.");

  return {
    email,
    name: String(payload.name ?? email.split("@")[0]),
    picture: String(payload.picture ?? ""),
    sub: String(payload.sub ?? ""),
  };
}

/**
 * Signs a verified Google account in.
 * - An existing owner (admins row) with that email gets the owner console.
 * - GOOGLE_OWNER_EMAIL, when configured, is provisioned as the owner.
 * - Otherwise a student account is found or created on first sign-in.
 */
export async function signInWithGoogleProfile(profile: GoogleProfile) {
  const ownerEmail = process.env.GOOGLE_OWNER_EMAIL?.trim().toLowerCase();

  const existingAdmin = (
    await db.select().from(admins).where(eq(admins.email, profile.email)).limit(1)
  )[0];

  if (existingAdmin) {
    await createSession(existingAdmin.id, "admin");
    return { role: "admin" as const, name: existingAdmin.name, created: false };
  }

  if (ownerEmail && ownerEmail === profile.email) {
    const inserted = await db
      .insert(admins)
      .values({
        name: profile.name || "PG Owner",
        email: profile.email,
        passwordHash: hashPassword(randomBytes(32).toString("hex")),
        role: "owner",
      })
      .returning();
    await createSession(inserted[0].id, "admin");
    return { role: "admin" as const, name: inserted[0].name, created: true };
  }

  const existingStudent = (
    await db.select().from(students).where(eq(students.email, profile.email)).limit(1)
  )[0];

  if (existingStudent) {
    await createSession(existingStudent.id, "student");
    return { role: "student" as const, name: existingStudent.name, created: false };
  }

  const created = await db
    .insert(students)
    .values({
      name: profile.name || profile.email.split("@")[0],
      email: profile.email,
      // Google-authenticated accounts get an unusable random password; they sign in
      // with Google unless they later set a password.
      passwordHash: hashPassword(randomBytes(32).toString("hex")),
      authProvider: "google",
    })
    .returning();

  await createSession(created[0].id, "student");
  return { role: "student" as const, name: created[0].name, created: true };
}

export async function handleGoogleCredential(credential: string) {
  try {
    const profile = await verifyGoogleIdToken(credential);
    const session = await signInWithGoogleProfile(profile);
    return Response.json({ ok: true, email: profile.email, ...session });
  } catch (error) {
    return Response.json({ error: errorMessage(error) }, { status: 401 });
  }
}
