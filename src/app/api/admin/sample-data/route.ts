import { getCurrentUser } from "@/lib/auth";
import { clearDemoData, seedDemoData } from "@/lib/seed";
import { errorMessage } from "@/lib/validation";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return Response.json({ error: "Owner access required." }, { status: 403 });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as { action?: string };
    if (body.action === "clear") {
      const result = await clearDemoData();
      return Response.json({ ok: true, action: "clear", ...result });
    }
    const result = await seedDemoData();
    return Response.json({ ok: true, action: "load", ...result });
  } catch (error) {
    return Response.json({ error: errorMessage(error) }, { status: 500 });
  }
}
