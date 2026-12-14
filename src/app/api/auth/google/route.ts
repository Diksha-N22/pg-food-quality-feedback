import { handleGoogleCredential } from "@/lib/google";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { credential?: unknown };
  const credential = typeof body.credential === "string" ? body.credential : "";
  if (!credential) {
    return Response.json({ error: "Google did not return a sign-in credential." }, { status: 400 });
  }
  return handleGoogleCredential(credential);
}
