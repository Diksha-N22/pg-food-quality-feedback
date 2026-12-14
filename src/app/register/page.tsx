import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/auth-forms";
import { Icon } from "@/components/icons";
import { Card } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { getGoogleConfig } from "@/lib/google";
import { isQuickGmailSignInEnabled } from "@/lib/gmail-quick";
import { headers } from "next/headers";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Student registration · MessPulse" };

export default async function RegisterPage() {
  const user = await getCurrentUser();
  if (user) redirect(user.role === "admin" ? "/admin" : "/student");
  const config = getGoogleConfig();
  const headerList = await headers();
  const host = headerList.get("host") ?? "localhost:3000";
  const proto = headerList.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  const google = {
    enabled: config.enabled,
    clientId: config.clientId,
    origin: `${proto}://${host}`,
    quickSignIn: isQuickGmailSignInEnabled(),
  };

  return (
    <div className="app-surface min-h-screen px-4 py-10 sm:px-6">
      <div className="mx-auto grid max-w-4xl gap-6 lg:grid-cols-[1fr_1.1fr] lg:items-center">
        <div>
          <Link href="/" className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-600 text-white">
              <Icon name="logo" className="h-5 w-5" />
            </span>
            <span>
              <span className="block text-sm font-bold leading-tight text-navy-900">MessPulse</span>
              <span className="block text-[10px] uppercase tracking-wider text-navy-400">Student registration</span>
            </span>
          </Link>
          <h1 className="mt-6 text-2xl font-bold tracking-tight text-navy-900">Make your mess food better.</h1>
          <p className="mt-2 text-sm leading-relaxed text-navy-500">
            One honest review per meal gives the owner the signal they need. Your feedback is analysed by the sentiment
            model and your contact details stay private.
          </p>
          <ul className="mt-5 space-y-2.5 text-xs text-navy-500">
            {[
              "Rate taste, freshness, quantity, cleanliness and overall quality",
              "Attach a photo for an automatic quality check",
              "Raise complaints and track their resolution",
              "See the AI sentiment for every review you submit",
            ].map((item) => (
              <li key={item} className="flex items-start gap-2">
                <Icon name="check" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600" />
                {item}
              </li>
            ))}
          </ul>
          <p className="mt-6 text-xs text-navy-400">
            Already have an account?{" "}
            <Link href="/login" className="font-semibold text-brand-700 hover:underline">
              Sign in
            </Link>
          </p>
        </div>

        <Card className="p-6">
          <RegisterForm google={google} />
        </Card>
      </div>
    </div>
  );
}
