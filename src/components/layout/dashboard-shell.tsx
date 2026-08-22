"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import {
  CalendarDays,
  Heart,
  History,
  LayoutDashboard,
  UserRound,
} from "lucide-react";
import { PageShell } from "@/components/layout/page-shell";
import { useSession } from "@/components/providers/session-provider";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/dashboard/bookings", label: "การจองของฉัน", icon: CalendarDays },
  { href: "/dashboard/favorites", label: "Favorites", icon: Heart },
  { href: "/dashboard/history", label: "ประวัติการจอง", icon: History },
  { href: "/dashboard/profile", label: "Profile", icon: UserRound },
];

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, hydrated } = useSession();

  useEffect(() => {
    if (hydrated && !user) router.replace("/login?next=/dashboard");
  }, [hydrated, user, router]);

  if (!hydrated || !user) {
    return (
      <div className="grid min-h-screen place-items-center bg-paper-100 text-stone-600">
        กำลังโหลด…
      </div>
    );
  }

  return (
    <PageShell>
      <div className="container grid gap-8 py-8 lg:grid-cols-[220px_1fr]">
        <aside className="h-fit rounded-3xl border border-forest-900/8 bg-paper-50 p-3 shadow-soft">
          <p className="px-3 py-2 text-[11px] uppercase tracking-[0.22em] text-stone-500">
            {user.name}
          </p>
          <nav className="space-y-1">
            {NAV.map((item) => {
              const active =
                item.href === "/dashboard"
                  ? pathname === item.href
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-2.5 rounded-2xl px-3 py-2.5 text-sm font-medium transition",
                    active
                      ? "bg-forest-800 text-paper-50"
                      : "text-stone-600 hover:bg-forest-800/[.06] hover:text-forest-900",
                  )}
                >
                  <item.icon className="size-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </aside>
        <div>{children}</div>
      </div>
    </PageShell>
  );
}
