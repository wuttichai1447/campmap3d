"use client";

import Link from "next/link";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { Button } from "@/components/ui/button";
import { useSession } from "@/components/providers/session-provider";
import { api } from "@/lib/api";
import { BOOKING_STATUS_LABEL, formatDate, thb } from "@/lib/format";
import type { Booking } from "@/lib/types";
import { useEffect, useState } from "react";

export default function HistoryPage() {
  const { user } = useSession();
  const [history, setHistory] = useState<Booking[]>([]);

  useEffect(() => {
    if (!user) return;
    api.listBookings().then((rows) =>
      setHistory(
        rows.filter((b) => b.status === "COMPLETED" || b.status === "CANCELLED"),
      ),
    );
  }, [user?.id]);

  return (
    <DashboardShell>
      <p className="eyebrow text-moss-600">History</p>
      <h1 className="mt-2 font-display text-3xl font-semibold text-forest-900">
        ประวัติการจอง
      </h1>
      {history.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-dashed border-forest-900/20 bg-paper-50 px-6 py-16 text-center">
          <p className="text-stone-600">ยังไม่มีประวัติการจอง</p>
          <Button asChild className="mt-4" variant="outline">
            <Link href="/dashboard/bookings">ดูการจองปัจจุบัน</Link>
          </Button>
        </div>
      ) : (
        <div className="mt-8 space-y-3">
          {history.map((b) => (
            <div
              key={b.id}
              className="flex flex-col gap-2 rounded-2xl border border-forest-900/8 bg-paper-50 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="font-medium text-forest-900">{b.campName}</p>
                <p className="text-sm text-stone-600">
                  {formatDate(b.checkIn)} · {BOOKING_STATUS_LABEL[b.status]} ·{" "}
                  {thb(b.total)}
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
