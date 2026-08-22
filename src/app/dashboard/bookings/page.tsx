"use client";

import Image from "next/image";
import Link from "next/link";
import { toast } from "sonner";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useSession } from "@/components/providers/session-provider";
import { api } from "@/lib/api";
import {
  BOOKING_STATUS_LABEL,
  formatDate,
  thb,
} from "@/lib/format";
import type { Booking } from "@/lib/types";
import { useEffect, useState } from "react";

export default function BookingsPage() {
  const { user } = useSession();
  const [mine, setMine] = useState<Booking[]>([]);

  const reload = async () => {
    const rows = await api.listBookings();
    setMine(rows.filter((b) => b.status !== "COMPLETED" && b.status !== "CANCELLED"));
  };

  useEffect(() => {
    if (user) void reload();
  }, [user?.id]);

  return (
    <DashboardShell>
      <p className="eyebrow text-moss-600">Bookings</p>
      <h1 className="mt-2 font-display text-3xl font-semibold text-forest-900">
        การจองของฉัน
      </h1>

      {mine.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-dashed border-forest-900/20 bg-paper-50 px-6 py-16 text-center">
          <p className="text-stone-600">ยังไม่มีการจอง</p>
          <Button asChild className="mt-4" variant="ember">
            <Link href="/search">เริ่มค้นหาลาน</Link>
          </Button>
        </div>
      ) : (
        <div className="mt-8 space-y-4">
          {mine.map((b) => (
            <article
              key={b.id}
              className="overflow-hidden rounded-3xl border border-forest-900/8 bg-paper-50 shadow-soft"
            >
              <div className="grid gap-4 p-4 sm:grid-cols-[140px_1fr_auto] sm:items-center">
                <div className="relative aspect-[4/3] overflow-hidden rounded-2xl sm:aspect-auto sm:h-28">
                  <Image
                    src={b.campImage}
                    alt={b.campName}
                    fill
                    className="object-cover"
                    sizes="140px"
                  />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-xl text-forest-900">
                      {b.campName}
                    </h2>
                    <Badge
                      className={
                        b.status === "CONFIRMED"
                          ? "rounded-full bg-moss-500/15 text-forest-800"
                          : b.status === "PENDING"
                            ? "rounded-full bg-ember-500/15 text-ember-600"
                            : b.status === "CANCELLED"
                              ? "rounded-full bg-status-booked/15 text-status-booked"
                              : "rounded-full bg-stone-500/15 text-stone-600"
                      }
                    >
                      {BOOKING_STATUS_LABEL[b.status]}
                    </Badge>
                  </div>
                  <p className="mt-1 text-sm text-stone-600">
                    พื้นที่ {b.plotNames.join(", ")} · {formatDate(b.checkIn)} –{" "}
                    {formatDate(b.checkOut)}
                  </p>
                  {b.equipment?.length > 0 && (
                    <p className="mt-1 text-xs text-stone-500">
                      เช่า {b.equipment.map((e) => `${e.name} ×${e.qty}`).join(", ")}
                    </p>
                  )}
                  <p className="mt-1 font-mono text-xs text-stone-500">
                    {b.code} · {thb(b.total)}
                  </p>
                </div>
                <div className="flex flex-col gap-2">
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/booking/${b.id}`}>ดูรายละเอียด</Link>
                  </Button>
                  <Button asChild size="sm" variant="ghost">
                    <Link href={`/camp/${b.campingSiteId}/map`}>ดูแผนที่</Link>
                  </Button>
                  {(b.status === "PENDING" || b.status === "CONFIRMED") && (
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={async () => {
                        try {
                          await api.updateBookingStatus(b.id, "CANCELLED");
                          toast.success("ยกเลิกการจองแล้ว");
                          await reload();
                        } catch (err) {
                          toast.error(
                            err instanceof Error ? err.message : "ยกเลิกไม่สำเร็จ",
                          );
                        }
                      }}
                    >
                      ยกเลิกการจอง
                    </Button>
                  )}
                  {b.status === "PENDING" && (
                    <Button asChild size="sm" variant="ember">
                      <Link href={`/checkout/payment?booking=${b.id}`}>
                        ชำระเงิน
                      </Link>
                    </Button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </DashboardShell>
  );
}
