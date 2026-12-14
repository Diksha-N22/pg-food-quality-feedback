import type { ReactNode } from "react";
import { requireStudent } from "@/lib/auth";
import { StudentHeader } from "@/components/nav";

export default async function StudentLayout({ children }: { children: ReactNode }) {
  const { student } = await requireStudent();
  return (
    <div className="app-surface min-h-screen">
      <StudentHeader name={student.name} roomNo={student.roomNo} />
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:py-8">{children}</main>
      <footer className="mx-auto max-w-6xl px-4 pb-8 text-[10px] leading-relaxed text-navy-400 sm:px-6">
        MessPulse student portal · AI analysis supports the PG owner — it does not certify food safety or freshness. If you
        feel unwell after a meal, contact the owner and a doctor.
      </footer>
    </div>
  );
}
