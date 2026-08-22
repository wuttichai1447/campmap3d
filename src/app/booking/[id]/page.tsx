"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { CheckCircle2, MapPinned } from "lucide-react";
import { PageShell } from "@/components/layout/page-shell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { api } from "@/lib/api";
import {
  BOOKING_STATUS_LABEL,
  formatDate,
  thb,
} from "@/lib/format";
import { useAppStore } from "@/lib/store";
import type { Booking } from "@/lib/types";

export default function BookingSuccessPage() {
  const { id } = useParams<{ id: string }>();
  const clearDraft = useAppStore((s) => s.clearDraft);
  const [booking, setBooking] = useState<Booking | null>(null);

  useEffect(() => {
    clearDraft();
    api.getBooking(id).then(setBooking).catch(() => setBooking(null));
  }, [id, clearDraft]);

  const checkInQr = useMemo(() => {
    if (!booking) return "";
    return `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(
      `CHECKIN|${booking.code}`,
    )}`;
  }, [booking]);

  if (!booking) {
    return (
      <PageShell>
        <div className="container py-24 text-center">
          <h1 className="font-display text-3xl">ไม่พบการจอง</h1>
          <Button asChild className="mt-6">
            <Link href="/dashboard/bookings">การจองของฉัน</Link>
          </Button>
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell>
      <div className="container max-w-2xl py-12">
        <div className="rounded-[2rem] border border-forest-900/8 bg-paper-50 p-8 text-center shadow-lift">
          <div className="mx-auto grid size-16 place-items-center rounded-full bg-moss-500/15 text-moss-600">
            <CheckCircle2 className="size-8" />
          </div>
          <p className="eyebrow mt-6 text-moss-600">Booking success</p>
          <h1 className="mt-2 font-display text-4xl font-semibold text-forest-900">
            จองสำเร็จแล้ว
          </h1>
          <p className="mt-2 text-stone-600">
            บันทึก Booking ID ไว้สำหรับเช็คอินที่ลาน
          </p>

          <div className="mt-6 inline-flex items-center gap-2 rounded-full bg-forest-800 px-5 py-2.5 font-mono text-sm text-paper-50">
            {booking.code}
          </div>

          <Badge className="ml-2 rounded-full bg-moss-500/15 text-forest-800 hover:bg-moss-500/15">
            {BOOKING_STATUS_LABEL[booking.status]}
          </Badge>

          <img
            src={checkInQr}
            alt="Check-in QR"
            width={200}
            height={200}
            className="mx-auto mt-8 rounded-2xl border border-forest-900/10 bg-white p-3"
          />
          <p className="mt-3 text-xs text-stone-500">QR Code สำหรับ Check-in</p>

          <dl className="mt-8 space-y-2.5 rounded-2xl bg-paper-200/60 p-5 text-left text-sm">
            <Row label="ลานกางเต็นท์" value={booking.campName} />
            <Row label="พื้นที่" value={booking.plotNames.join(", ")} />
            {booking.equipment?.length > 0 && (
              <Row
                label="อุปกรณ์เช่า"
                value={booking.equipment
                  .map((e) => `${e.name} ×${e.qty}`)
                  .join(", ")}
              />
            )}
            <Row label="Check-in" value={formatDate(booking.checkIn)} />
            <Row label="Check-out" value={formatDate(booking.checkOut)} />
            <Row label="จำนวนคืน" value={`${booking.nights} คืน`} />
            <Row label="ยอดชำระ" value={thb(booking.total)} />
            {booking.payment && (
              <Row label="อ้างอิงการชำระ" value={booking.payment.reference} />
            )}
          </dl>

          <div className="mt-8 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Button asChild variant="ember">
              <Link href={`/camp/${booking.campingSiteId}/map`}>
                <MapPinned className="size-4" />
                ดูแผนที่
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/dashboard/bookings">การจองของฉัน</Link>
            </Button>
          </div>
        </div>
      </div>
    </PageShell>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-stone-600">{label}</dt>
      <dd className="font-medium text-forest-900">{value}</dd>
    </div>
  );
}
