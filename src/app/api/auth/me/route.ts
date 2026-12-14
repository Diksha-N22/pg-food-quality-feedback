import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ user: null }, { status: 200 });
  if (user.role === "admin") {
    return Response.json({
      user: { role: "admin", name: user.admin.name, email: user.admin.email },
    });
  }
  return Response.json({
    user: {
      role: "student",
      name: user.student.name,
      email: user.student.email,
      roomNo: user.student.roomNo,
    },
  });
}
