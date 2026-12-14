import type { ReactNode } from "react";
import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { AdminSidebar } from "@/components/nav";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Owner dashboard · MessPulse" };

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const { admin } = await requireAdmin();
  return (
    <div className="app-surface min-h-screen lg:flex">
      <AdminSidebar name={admin.name} />
      <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl">{children}</div>
        <footer className="mx-auto mt-8 max-w-6xl border-t border-navy-100 pt-3 text-[10px] leading-relaxed text-navy-400">
          MessPulse owner console · AI outputs are decision support only. Sentiment and image checks cannot certify food
          safety, freshness or contamination — always inspect flagged records manually.
        </footer>
      </main>
    </div>
  );
}
