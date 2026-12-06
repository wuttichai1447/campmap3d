"use client";

import Link from "next/link";
import Image from "next/image";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { Button } from "@/components/ui/button";
import { useSession } from "@/components/providers/session-provider";
import { api } from "@/lib/api";
import { BOOKING_STATUS_LABEL, bookingUnits, formatDate, thb } from "@/lib/format";
import { useAppStore } from "@/lib/store";
import type { Booking } from "@/lib/types";
import { useEffect, useState } from "react";

export default function DashboardPage() {
  const { user } = useSession();
  const favorites = useAppStore((s) => s.favorites);
  const [mine, setMine] = useState<Booking[]>([]);

  useEffect(() => {
    if (!user) return;
    api.listBookings().then(setMine);
  }, [user?.id]);

  const upcoming = mine.filter(
    (b) => b.status === "CONFIRMED" || b.status === "PENDING",
  );

  return (
    <DashboardShell>
      <p className="eyebrow text-moss-600">Dashboard</p>
      <h1 className="mt-2 font-display text-3xl font-semibold text-forest-900">
        สวัสดี {user?.name.split(" ")[0]}
      </h1>
      <p className="mt-1 text-stone-600">
        จัดการการจอง Favorites และโปรไฟล์ของคุณ
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {[
          { label: "การจองทั้งหมด", value: mine.length },
          { label: "รอดำเนินการ", value: upcoming.length },
          { label: "Favorites", value: favorites.length },
        ].map((s) => (
          <div
            key={s.label}
            className="rounded-3xl border border-forest-900/8 bg-paper-50 p-5 shadow-soft"
          >
            <p className="text-xs uppercase tracking-wider text-stone-500">
              {s.label}
            </p>
            <p className="mt-2 font-display text-3xl text-forest-900">
              {s.value}
            </p>
          </div>
        ))}
      </div>

      <h2 className="mt-10 font-display text-xl text-forest-900">
        การจองล่าสุด
      </h2>
      {mine.length === 0 ? (
        <Empty
          title="ยังไม่มีการจอง"
          href="/search"
          cta="ค้นหาลานกางเต็นท์"
        />
      ) : (
        <div className="mt-4 space-y-3">
          {mine.slice(0, 3).map((b) => (
            <div
              key={b.id}
              className="flex flex-col gap-4 rounded-2xl border border-forest-900/8 bg-paper-50 p-4 sm:flex-row sm:items-center"
            >
              <div className="relative h-20 w-full overflow-hidden rounded-xl sm:w-28">
                <Image
                  src={b.campImage}
                  alt={b.campName}
                  fill
                  className="object-cover"
                  sizes="112px"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-medium text-forest-900">{b.campName}</p>
                <p className="text-sm text-stone-600">
                  {bookingUnits(b)} · {formatDate(b.checkIn)}
                </p>
                <p className="text-xs text-stone-500">
                  {b.code} · {BOOKING_STATUS_LABEL[b.status]} · {thb(b.total)}
                </p>
              </div>
              <Button asChild size="sm" variant="outline">
                <Link href={`/booking/${b.id}`}>ดูรายละเอียด</Link>
              </Button>
            </div>
          ))}
        </div>
      )}
    </DashboardShell>
  );
}

function Empty({
  title,
  href,
  cta,
}: {
  title: string;
  href: string;
  cta: string;
}) {
  return (
    <div className="mt-4 rounded-3xl border border-dashed border-forest-900/20 bg-paper-50 px-6 py-14 text-center">
      <p className="text-stone-600">{title}</p>
      <Button asChild className="mt-4" variant="ember">
        <Link href={href}>{cta}</Link>
      </Button>
    </div>
  );
}
