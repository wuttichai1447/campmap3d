"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Ban,
  Banknote,
  Check,
  LogIn,
  LogOut,
  Phone,
  RotateCcw,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { api, type AdminBookingAction } from "@/lib/api";
import {
  BOOKING_KIND_LABEL,
  BOOKING_SOURCE_LABEL,
  BOOKING_STATUS_CLASS,
  BOOKING_STATUS_LABEL,
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS_LABEL,
  bookingUnits,
  bookingUnitsLabel,
  formatDate,
  formatDateTime,
  thb,
} from "@/lib/format";
import type { Booking } from "@/lib/types";

export function BookingDetailSheet({
  booking,
  open,
  onOpenChange,
  onChanged,
}: {
  booking: Booking | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChanged: (b: Booking) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [slip, setSlip] = useState<string | null>(null);
  const [rejectNote, setRejectNote] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    setSlip(null);
    setRejectNote("");
    setNote(booking?.adminNote ?? "");
    if (booking?.payment?.hasSlip && open) {
      api.admin
        .getSlip(booking.id)
        .then((r) => setSlip(r.slipImage))
        .catch(() => setSlip(null));
    }
  }, [booking?.id, booking?.payment?.hasSlip, booking?.adminNote, open]);

  if (!booking) return null;

  const run = async (fn: () => Promise<Booking>, ok: string) => {
    setBusy(true);
    try {
      const b = await fn();
      onChanged(b);
      toast.success(ok);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "ทำรายการไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  };
  const act = (body: AdminBookingAction, ok: string) =>
    run(() => api.admin.updateBooking(booking.id, body), ok);

  const s = booking.status;
  const open_ = s !== "CANCELLED" && s !== "COMPLETED";

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto bg-paper-50 sm:max-w-lg">
        <SheetHeader className="text-left">
          <SheetTitle className="font-mono text-lg">{booking.code}</SheetTitle>
          <div className="flex flex-wrap gap-1.5">
            <Badge className={`rounded-full hover:bg-inherit ${BOOKING_STATUS_CLASS[s]}`}>
              {BOOKING_STATUS_LABEL[s]}
            </Badge>
            <Badge variant="outline" className="rounded-full">
              {BOOKING_KIND_LABEL[booking.kind]}
            </Badge>
            <Badge variant="outline" className="rounded-full">
              {BOOKING_SOURCE_LABEL[booking.source]}
            </Badge>
            {booking.status === "CONFIRMED" && booking.checkedInAt && !booking.checkedOutAt && (
              <Badge className="rounded-full bg-forest-800 text-paper-50 hover:bg-forest-800">
                เข้าพักอยู่
              </Badge>
            )}
          </div>
        </SheetHeader>

        <div className="mt-5 space-y-5 text-sm">
          <section className="rounded-2xl bg-paper-200/60 p-4">
            <p className="font-medium text-forest-900">{booking.contact.name}</p>
            <a
              href={`tel:${booking.contact.phone}`}
              className="mt-1 inline-flex items-center gap-1.5 text-moss-700 hover:underline"
            >
              <Phone className="size-3.5" />
              {booking.contact.phone}
            </a>
            {booking.contact.email && (
              <p className="text-stone-600">{booking.contact.email}</p>
            )}
            {booking.contact.note && (
              <p className="mt-2 rounded-xl bg-paper-50 p-2 text-stone-700">
                “{booking.contact.note}”
              </p>
            )}
          </section>

          <dl className="space-y-1.5">
            <Row label="ที่พัก" value={booking.campName} />
            <Row label={bookingUnitsLabel(booking)} value={bookingUnits(booking)} />
            {booking.rooms.length > 0 && (
              <Row
                label="ผู้เข้าพักต่อห้อง"
                value={booking.rooms.map((r) => `${r.name}: ${r.guests}`).join(", ")}
              />
            )}
            {booking.ratePlanName && <Row label="แพ็กเกจ" value={booking.ratePlanName} />}
            <Row
              label="วันที่"
              value={`${formatDate(booking.checkIn)} – ${formatDate(booking.checkOut)} (${booking.nights} คืน)`}
            />
            <Row label="ผู้เข้าพัก" value={`${booking.guests} คน`} />
            {booking.equipment.length > 0 && (
              <Row
                label="อุปกรณ์เช่า"
                value={booking.equipment.map((e) => `${e.name} ×${e.qty}`).join(", ")}
              />
            )}
            {booking.checkedInAt && (
              <Row label="เช็คอินเมื่อ" value={formatDateTime(booking.checkedInAt)} />
            )}
            {booking.checkedOutAt && (
              <Row label="เช็คเอาท์เมื่อ" value={formatDateTime(booking.checkedOutAt)} />
            )}
            <Row label="สร้างเมื่อ" value={formatDateTime(booking.createdAt)} />
          </dl>

          <dl className="space-y-1.5 border-t border-forest-900/10 pt-4">
            <Row label="ค่าห้อง/พื้นที่" value={thb(booking.subtotal)} />
            {booking.ratePlanTotal > 0 && (
              <Row label="แพ็กเกจ" value={thb(booking.ratePlanTotal)} />
            )}
            {booking.equipmentTotal > 0 && (
              <Row label="อุปกรณ์" value={thb(booking.equipmentTotal)} />
            )}
            {booking.serviceFee > 0 && (
              <Row label="ค่าบริการ" value={thb(booking.serviceFee)} />
            )}
            <div className="flex justify-between pt-1 text-base font-semibold text-forest-900">
              <span>ยอดรวม</span>
              <span>{thb(booking.total)}</span>
            </div>
            {booking.payment && (
              <p className="text-xs text-stone-500">
                {PAYMENT_METHOD_LABEL[booking.payment.method]} ·{" "}
                {PAYMENT_STATUS_LABEL[booking.payment.status]} · {booking.payment.reference}
                {booking.payment.note ? ` · ${booking.payment.note}` : ""}
              </p>
            )}
          </dl>

          {slip && (
            <section>
              <p className="mb-2 font-medium text-forest-900">สลิปที่ลูกค้าแนบ</p>
              <a href={slip} target="_blank" rel="noreferrer">
                <img src={slip} alt="slip" className="max-h-96 rounded-2xl border border-forest-900/10" />
              </a>
            </section>
          )}

          {s === "VERIFYING" && (
            <section className="space-y-2 rounded-2xl border border-sky-500/30 bg-sky-500/5 p-4">
              <p className="font-medium text-forest-900">ตรวจสอบสลิป</p>
              <p className="text-xs text-stone-600">
                เช็คยอด {thb(booking.total)} และชื่อบัญชีปลายทางให้ตรงก่อนอนุมัติ
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  disabled={busy}
                  onClick={() =>
                    run(() => api.admin.verifyPayment(booking.id, true), "อนุมัติการชำระเงินแล้ว")
                  }
                >
                  <Check />
                  อนุมัติ
                </Button>
                <Input
                  value={rejectNote}
                  onChange={(e) => setRejectNote(e.target.value)}
                  placeholder="เหตุผลที่ไม่ผ่าน (ลูกค้าจะเห็น)"
                  className="h-9 flex-1 rounded-full"
                />
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    run(
                      () => api.admin.verifyPayment(booking.id, false, rejectNote || undefined),
                      "ปฏิเสธสลิปแล้ว",
                    )
                  }
                >
                  <X />
                  ไม่ผ่าน
                </Button>
              </div>
            </section>
          )}

          <section className="flex flex-wrap gap-2">
            {s === "PENDING" && (
              <>
                <Button
                  size="sm"
                  disabled={busy}
                  onClick={() =>
                    act({ action: "mark-paid", method: "CASH" }, "บันทึกรับเงินสดแล้ว")
                  }
                >
                  <Banknote />
                  รับเงินสด
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    act({ action: "mark-paid", method: "TRANSFER" }, "บันทึกรับโอนแล้ว")
                  }
                >
                  รับโอนแล้ว
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => act({ action: "confirm" }, "ยืนยันการจองแล้ว")}
                >
                  ยืนยัน (ยังไม่ชำระ)
                </Button>
              </>
            )}
            {s === "CONFIRMED" && !booking.checkedInAt && (
              <Button
                size="sm"
                variant="ember"
                disabled={busy}
                onClick={() => act({ action: "checkin" }, "เช็คอินแล้ว")}
              >
                <LogIn />
                เช็คอิน
              </Button>
            )}
            {s === "CONFIRMED" && (
              <Button
                size="sm"
                variant={booking.checkedInAt ? "ember" : "outline"}
                disabled={busy}
                onClick={() => act({ action: "checkout" }, "เช็คเอาท์แล้ว")}
              >
                <LogOut />
                เช็คเอาท์
              </Button>
            )}
            {open_ && (
              <Button
                size="sm"
                variant="destructive"
                disabled={busy}
                onClick={() => {
                  if (window.confirm(`ยกเลิกการจอง ${booking.code}?`)) {
                    void act({ action: "cancel" }, "ยกเลิกการจองแล้ว");
                  }
                }}
              >
                <Ban />
                ยกเลิก
              </Button>
            )}
            {s === "CANCELLED" && (
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => act({ action: "confirm" }, "เปิดการจองอีกครั้งแล้ว")}
              >
                <RotateCcw />
                เปิดการจองอีกครั้ง
              </Button>
            )}
          </section>

          <section className="space-y-2 border-t border-forest-900/10 pt-4">
            <p className="font-medium text-forest-900">บันทึกภายใน (ลูกค้าไม่เห็น)</p>
            <Textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="min-h-20 rounded-xl"
              placeholder="เช่น มัดจำแล้ว 500 / ขอเตียงเสริม"
            />
            <Button
              size="sm"
              variant="outline"
              disabled={busy || note === (booking.adminNote ?? "")}
              onClick={() => act({ action: "note", adminNote: note }, "บันทึกแล้ว")}
            >
              บันทึก
            </Button>
          </section>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="shrink-0 text-stone-600">{label}</dt>
      <dd className="text-right font-medium text-forest-900">{value}</dd>
    </div>
  );
}
