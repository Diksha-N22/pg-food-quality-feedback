import { eq } from "drizzle-orm";
import { db } from "@/db";
import { foodImages } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorised", { status: 401 });

  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });

  const rows = await db.select().from(foodImages).where(eq(foodImages.id, id)).limit(1);
  const image = rows[0];
  if (!image) return new Response("Not found", { status: 404 });

  // Access control: students may only read their own photographs.
  if (user.role === "student" && image.studentId !== user.student.id) {
    return new Response("Forbidden", { status: 403 });
  }

  const full = new URL(request.url).searchParams.get("size") === "full";
  const payload = Buffer.from(full ? image.imageData : image.thumbnailData, "base64");

  return new Response(new Uint8Array(payload), {
    headers: {
      "Content-Type": image.mimeType,
      "Content-Length": String(payload.length),
      "Cache-Control": "private, max-age=3600",
      "Content-Disposition": `inline; filename="${image.fileName.replace(/[^a-zA-Z0-9._-]/g, "_")}"`,
    },
  });
}
