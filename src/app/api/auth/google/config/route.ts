import { getGoogleConfig } from "@/lib/google";
import { isQuickGmailSignInEnabled } from "@/lib/gmail-quick";

export const dynamic = "force-dynamic";

/** Public runtime configuration for the Google Identity Services button. */
export async function GET(request: Request) {
  const { enabled, clientId } = getGoogleConfig();
  const url = new URL(request.url);
  const origin =
    request.headers.get("x-forwarded-proto") && request.headers.get("host")
      ? `${request.headers.get("x-forwarded-proto")}://${request.headers.get("host")}`
      : url.origin;
  return Response.json({
    enabled,
    clientId: enabled ? clientId : "",
    origin,
    quickSignIn: isQuickGmailSignInEnabled(),
  });
}
