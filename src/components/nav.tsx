"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Icon, type IconName } from "@/components/icons";

type NavItem = { href: string; label: string; icon: IconName };

function LogoutButton({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function logout() {
    setLoading(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={logout}
      disabled={loading}
      className={`focus-ring flex items-center gap-2 rounded-lg text-xs font-semibold text-navy-300 transition hover:text-white ${
        compact ? "px-2 py-1.5" : "w-full px-3 py-2"
      }`}
    >
      <Icon name="logout" className="h-4 w-4" />
      {compact ? null : loading ? "Signing out…" : "Sign out"}
    </button>
  );
}

export function StudentHeader({ name, roomNo }: { name: string; roomNo?: string | null }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const items: NavItem[] = [
    { href: "/student", label: "Overview", icon: "dashboard" },
    { href: "/student/review", label: "Rate a meal", icon: "star" },
    { href: "/student/reviews", label: "My reviews", icon: "history" },
    { href: "/student/complaints", label: "Complaints", icon: "alert" },
    { href: "/guide", label: "Guide", icon: "sparkles" },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-navy-100 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link href="/student" className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-600 text-white">
            <Icon name="logo" className="h-5 w-5" />
          </span>
          <span>
            <span className="block text-sm font-bold leading-tight text-navy-900">MessPulse</span>
            <span className="block text-[10px] font-medium uppercase tracking-wider text-navy-400">Student portal</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {items.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                  active ? "bg-brand-50 text-brand-700" : "text-navy-500 hover:bg-navy-50 hover:text-navy-800"
                }`}
              >
                <Icon name={item.icon} className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <div className="hidden text-right sm:block">
            <p className="text-xs font-semibold text-navy-900">{name}</p>
            <p className="text-[10px] text-navy-400">{roomNo ? `Room ${roomNo}` : "PG resident"}</p>
          </div>
          <div className="hidden rounded-lg bg-navy-900 p-1 md:block">
            <LogoutButton compact />
          </div>
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            className="focus-ring rounded-lg border border-navy-200 p-2 text-navy-600 md:hidden"
            aria-label="Toggle navigation"
          >
            <Icon name={open ? "close" : "menu"} className="h-5 w-5" />
          </button>
        </div>
      </div>
      {open ? (
        <div className="border-t border-navy-100 bg-white px-4 py-3 md:hidden">
          <nav className="grid gap-1">
            {items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${
                  pathname === item.href ? "bg-brand-50 text-brand-700" : "text-navy-600"
                }`}
              >
                <Icon name={item.icon} className="h-4 w-4" />
                {item.label}
              </Link>
            ))}
            <div className="mt-2 rounded-lg bg-navy-900 px-2 py-1.5">
              <LogoutButton />
            </div>
          </nav>
        </div>
      ) : null}
    </header>
  );
}

export function AdminSidebar({ name }: { name: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const items: NavItem[] = [
    { href: "/admin", label: "Overview", icon: "dashboard" },
    { href: "/admin/reviews", label: "Reviews", icon: "star" },
    { href: "/admin/complaints", label: "Complaints", icon: "alert" },
    { href: "/admin/images", label: "Food photos", icon: "camera" },
    { href: "/admin/insights", label: "AI insights", icon: "sparkles" },
    { href: "/admin/reports", label: "Reports", icon: "download" },
  ];

  const links = (
    <nav className="grid gap-1">
      {items.map((item) => {
        const active = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setOpen(false)}
            className={`flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-xs font-semibold transition ${
              active
                ? "bg-white/12 text-white shadow-[inset_2px_0_0_0_var(--color-brand-400)]"
                : "text-navy-200/80 hover:bg-white/5 hover:text-white"
            }`}
          >
            <Icon name={item.icon} className="h-4 w-4" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <>
      <div className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-navy-100 bg-white px-4 lg:hidden">
        <Link href="/admin" className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-600 text-white">
            <Icon name="logo" className="h-4 w-4" />
          </span>
          <span className="text-sm font-bold text-navy-900">MessPulse Owner</span>
        </Link>
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="focus-ring rounded-lg border border-navy-200 p-2 text-navy-600"
          aria-label="Toggle navigation"
        >
          <Icon name={open ? "close" : "menu"} className="h-5 w-5" />
        </button>
      </div>
      {open ? (
        <div className="border-b border-navy-800 bg-navy-900 p-4 lg:hidden">
          {links}
          <div className="mt-3 border-t border-white/10 pt-3">
            <LogoutButton />
          </div>
        </div>
      ) : null}

      <aside className="hidden w-60 shrink-0 flex-col bg-navy-900 lg:sticky lg:top-0 lg:flex lg:h-screen">
        <div className="flex items-center gap-2.5 px-5 py-5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-500 text-white">
            <Icon name="logo" className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-bold leading-tight text-white">MessPulse</p>
            <p className="text-[10px] font-medium uppercase tracking-wider text-navy-300">Owner console</p>
          </div>
        </div>
        <div className="px-3">{links}</div>
        <div className="mt-auto space-y-3 p-4">
          <div className="rounded-xl bg-white/5 p-3 text-[10px] leading-relaxed text-navy-200">
            <p className="mb-1 flex items-center gap-1.5 font-semibold text-white">
              <Icon name="shield" className="h-3.5 w-3.5 text-brand-400" /> AI-assisted, human-verified
            </p>
            Sentiment and image checks support your judgement — they do not certify food safety.
          </div>
          <Link
            href="/guide"
            className="flex items-center gap-1.5 px-1 text-[10px] font-semibold text-navy-200 hover:text-white"
          >
            <Icon name="sparkles" className="h-3 w-3" /> Operating guide
          </Link>
          <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-3">
            <div>
              <p className="text-xs font-semibold text-white">{name}</p>
              <p className="text-[10px] text-navy-300">PG owner</p>
            </div>
            <LogoutButton compact />
          </div>
        </div>
      </aside>
    </>
  );
}
