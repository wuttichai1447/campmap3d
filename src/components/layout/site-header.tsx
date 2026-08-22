"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Heart,
  LogOut,
  Map as MapIcon,
  Menu,
  Search,
  Tent,
  UserRound,
  X,
} from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { useSession } from "@/components/providers/session-provider";
import { cn } from "@/lib/utils";
import { signOut } from "next-auth/react";

const LINKS = [
  { href: "/", label: "หน้าแรก" },
  { href: "/search", label: "ค้นหาลานกางเต็นท์", icon: Search },
  { href: "/map", label: "แผนที่", icon: MapIcon },
  { href: "/dashboard/bookings", label: "การจองของฉัน", icon: Tent },
  { href: "/dashboard/favorites", label: "Favorites", icon: Heart },
];

export function SiteHeader({
  tone = "auto",
}: {
  tone?: "auto" | "dark" | "light";
}) {
  const pathname = usePathname();
  const { user, isAdmin } = useSession();
  const [open, setOpen] = useState(false);

  const onDark =
    tone === "light" ||
    (tone === "auto" &&
      (pathname === "/" ||
        (pathname.startsWith("/camp/") && pathname.endsWith("/map"))));

  return (
    <header
      className={cn(
        "sticky top-0 z-50 border-b transition-colors",
        onDark
          ? "border-white/10 bg-forest-950/70 text-paper-50 backdrop-blur-xl"
          : "border-forest-900/8 bg-paper-50/85 text-forest-900 backdrop-blur-xl",
      )}
    >
      <div className="container flex h-16 items-center justify-between gap-4 lg:h-[4.25rem]">
        <Logo tone={onDark ? "light" : "dark"} />

        <nav className="hidden items-center gap-1 lg:flex">
          {LINKS.map((l) => {
            const active =
              l.href === "/"
                ? pathname === "/"
                : pathname === l.href || pathname.startsWith(`${l.href}/`);
            return (
              <Link
                key={l.href}
                href={l.href}
                className={cn(
                  "rounded-full px-3.5 py-2 text-[13px] font-medium transition-colors",
                  onDark
                    ? active
                      ? "bg-white/10 text-paper-50"
                      : "text-paper-100/70 hover:bg-white/8 hover:text-paper-50"
                    : active
                      ? "bg-forest-800/8 text-forest-900"
                      : "text-stone-600 hover:bg-forest-800/5 hover:text-forest-900",
                )}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          {isAdmin && (
            <Button asChild variant={onDark ? "dark" : "outline"} size="sm">
              <Link href="/admin">Admin</Link>
            </Button>
          )}
          {user ? (
            <>
              <Button asChild variant={onDark ? "dark" : "ghost"} size="sm">
                <Link href="/dashboard">
                  <UserRound className="size-4" />
                  {user.name.split(" ")[0]}
                </Link>
              </Button>
              <Button
                variant={onDark ? "ghost" : "outline"}
                size="sm"
                className={onDark ? "text-paper-100/80 hover:text-paper-50" : undefined}
                onClick={() => signOut({ callbackUrl: "/" })}
              >
                <LogOut className="size-4" />
                ออก
              </Button>
            </>
          ) : (
            <>
              <Button asChild variant={onDark ? "dark" : "ghost"} size="sm">
                <Link href="/login">Login</Link>
              </Button>
              <Button asChild variant={onDark ? "ember" : "default"} size="sm">
                <Link href="/register">Register</Link>
              </Button>
            </>
          )}
        </div>

        <Button
          variant={onDark ? "dark" : "outline"}
          size="icon-sm"
          className="lg:hidden"
          onClick={() => setOpen((v) => !v)}
          aria-label="เมนู"
        >
          {open ? <X /> : <Menu />}
        </Button>
      </div>

      {open && (
        <div
          className={cn(
            "border-t px-4 pb-5 pt-3 lg:hidden",
            onDark
              ? "border-white/10 bg-forest-950/95"
              : "border-forest-900/8 bg-paper-50",
          )}
        >
          <div className="flex flex-col gap-1">
            {LINKS.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="rounded-xl px-3 py-3 text-sm font-medium"
              >
                {l.label}
              </Link>
            ))}
            <div className="mt-2 flex gap-2">
              {user ? (
                <>
                  <Button asChild className="flex-1" onClick={() => setOpen(false)}>
                    <Link href="/dashboard">Dashboard</Link>
                  </Button>
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={() => {
                      void signOut({ callbackUrl: "/" });
                      setOpen(false);
                    }}
                  >
                    ออกจากระบบ
                  </Button>
                </>
              ) : (
                <>
                  <Button asChild variant="outline" className="flex-1">
                    <Link href="/login" onClick={() => setOpen(false)}>
                      Login
                    </Link>
                  </Button>
                  <Button asChild className="flex-1">
                    <Link href="/register" onClick={() => setOpen(false)}>
                      Register
                    </Link>
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
