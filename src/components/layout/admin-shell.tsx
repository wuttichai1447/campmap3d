"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { PageShell } from "@/components/layout/page-shell";
import { useSession } from "@/components/providers/session-provider";
import { cn } from "@/lib/utils";

const ADMIN_NAV = [
  { href: "/admin", label: "ภาพรวม" },
  { href: "/admin/bookings", label: "การจอง" },
  { href: "/admin/calendar", label: "ปฏิทิน" },
  { href: "/admin/rooms", label: "ห้องพัก" },
  { href: "/admin/pricing", label: "ราคา & แพ็กเกจ" },
  { href: "/admin/reports", label: "รายงาน" },
  { href: "/admin/settings", label: "ตั้งค่า" },
  { href: "/admin/camps", label: "ที่พัก/ลาน" },
  { href: "/admin/editor/mountain-camp", label: "3D Editor" },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, hydrated, isAdmin } = useSession();

  useEffect(() => {
    if (!hydrated) return;
    if (!user) router.replace("/login?next=/admin");
    else if (!isAdmin) router.replace("/dashboard");
  }, [hydrated, user, isAdmin, router]);

  if (!hydrated || !isAdmin) {
    return (
      <div className="grid min-h-screen place-items-center bg-paper-100 text-stone-600">
        กำลังตรวจสอบสิทธิ์…
      </div>
    );
  }

  return (
    <PageShell>
      <div className="border-b border-forest-900/8 bg-forest-950 text-paper-50">
        <div className="container flex flex-wrap items-center justify-between gap-3 py-4">
          <div>
            <p className="eyebrow text-moss-400">Admin console</p>
            <h1 className="font-display text-xl">ระบบหลังบ้าน</h1>
          </div>
          <nav className="flex flex-wrap gap-1">
            {ADMIN_NAV.map((n) => {
              const active =
                n.href === "/admin"
                  ? pathname === "/admin"
                  : n.href.includes("/editor")
                    ? pathname.startsWith("/admin/editor")
                    : pathname === n.href || pathname.startsWith(`${n.href}/`);
              return (
                <Link
                  key={n.href}
                  href={n.href}
                  className={cn(
                    "rounded-full px-3.5 py-1.5 text-sm transition",
                    active
                      ? "bg-paper-50 text-forest-900"
                      : "text-paper-100/70 hover:bg-white/10 hover:text-paper-50",
                  )}
                >
                  {n.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </div>
      <div className="container py-8">{children}</div>
    </PageShell>
  );
}
