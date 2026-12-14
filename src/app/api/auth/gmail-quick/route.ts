import { handleQuickGmailSignIn } from "@/lib/gmail-quick";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return handleQuickGmailSignIn(request);
}
