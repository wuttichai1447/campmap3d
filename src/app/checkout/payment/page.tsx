"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { CreditCard, Building2, QrCode } from "lucide-react";
import { toast } from "sonner";
import { PageShell } from "@/components/layout/page-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";
import { thb } from "@/lib/format";
import type { PaymentMethod } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useEffect } from "react";
import type { Booking } from "@/lib/types";

function PaymentInner() {
  const params = useSearchParams();
  const router = useRouter();
  const bookingId = params.get("booking") ?? "";

  const [booking, setBooking] = useState<Booking | null>(null);
  const [method, setMethod] = useState<PaymentMethod>("QR");
  const [card, setCard] = useState({ number: "", name: "", exp: "", cvc: "" });
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    if (!bookingId) return;
    api
      .getBooking(bookingId)
      .then(setBooking)
      .catch(() => setBooking(null));
  }, [bookingId]);

  const qrUrl = useMemo(() => {
    if (!booking) return "";
    const payload = encodeURIComponent(
      `CampMap|${booking.code}|${booking.total}`,
    );
    return `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${payload}`;
  }, [booking]);

  if (!booking) {
    return (
      <PageShell>
        <div className="container py-24 text-center">
          <h1 className="font-display text-3xl">ไม่พบรายการจอง</h1>
          <Button asChild className="mt-6">
            <Link href="/dashboard/bookings">การจองของฉัน</Link>
          </Button>
        </div>
      </PageShell>
    );
  }

  const pay = async () => {
    if (method === "CARD" && (!card.number || !card.name || !card.exp || !card.cvc)) {
      toast.error("กรอกข้อมูลบัตรให้ครบ");
      return;
    }
    setPaying(true);
    try {
      await api.createPayment(booking.id, method, booking.total);
      toast.success("ชำระเงินสำเร็จ");
      router.push(`/booking/${booking.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "ชำระเงินไม่สำเร็จ");
    } finally {
      setPaying(false);
    }
  };

  return (
    <PageShell>
      <div className="container max-w-3xl py-10">
        <p className="eyebrow text-moss-600">Mock Payment</p>
        <h1 className="mt-2 font-display text-4xl font-semibold text-forest-900">
          ชำระเงิน
        </h1>
        <p className="mt-2 text-stone-600">
          การจอง {booking.code} · ยอด {thb(booking.total)}
        </p>

        <div className="mt-8 grid gap-3 sm:grid-cols-3">
          {(
            [
              ["QR", "QR Payment", QrCode],
              ["TRANSFER", "Bank Transfer", Building2],
              ["CARD", "Credit Card", CreditCard],
            ] as const
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setMethod(key)}
              className={cn(
                "rounded-2xl border p-4 text-left transition",
                method === key
                  ? "border-forest-800 bg-forest-800 text-paper-50 shadow-soft"
                  : "border-forest-900/10 bg-paper-50 hover:border-forest-800/30",
              )}
            >
              <Icon className="size-5" />
              <p className="mt-3 font-medium">{label}</p>
            </button>
          ))}
        </div>

        <div className="mt-6 rounded-[1.75rem] border border-forest-900/8 bg-paper-50 p-6 shadow-soft">
          {method === "QR" && (
            <div className="flex flex-col items-center text-center">
              <img
                src={qrUrl}
                alt="QR Payment"
                className="rounded-2xl border border-forest-900/10 bg-white p-3"
                width={220}
                height={220}
              />
              <p className="mt-4 text-sm text-stone-600">
                สแกน QR เพื่อชำระ (โหมดจำลอง — กดยืนยันได้ทันที)
              </p>
            </div>
          )}

          {method === "TRANSFER" && (
            <div className="space-y-3 text-sm">
              <Row label="ธนาคาร" value="กสิกรไทย" />
              <Row label="ชื่อบัญชี" value="บริษัท แคมป์แมพ จำกัด" />
              <Row label="เลขบัญชี" value="123-4-56789-0" />
              <Row label="จำนวนเงิน" value={thb(booking.total)} />
              <p className="rounded-xl bg-paper-200/70 p-3 text-stone-600">
                โหมดจำลอง — ไม่ต้องโอนจริง กดยืนยันการชำระเงินได้เลย
              </p>
            </div>
          )}

          {method === "CARD" && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2 space-y-1.5">
                <Label>หมายเลขบัตร</Label>
                <Input
                  value={card.number}
                  onChange={(e) =>
                    setCard((c) => ({ ...c, number: e.target.value }))
                  }
                  placeholder="4242 4242 4242 4242"
                  className="h-11 rounded-xl"
                />
              </div>
              <div className="sm:col-span-2 space-y-1.5">
                <Label>ชื่อบนบัตร</Label>
                <Input
                  value={card.name}
                  onChange={(e) =>
                    setCard((c) => ({ ...c, name: e.target.value }))
                  }
                  className="h-11 rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <Label>หมดอายุ</Label>
                <Input
                  value={card.exp}
                  onChange={(e) =>
                    setCard((c) => ({ ...c, exp: e.target.value }))
                  }
                  placeholder="MM/YY"
                  className="h-11 rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <Label>CVC</Label>
                <Input
                  value={card.cvc}
                  onChange={(e) =>
                    setCard((c) => ({ ...c, cvc: e.target.value }))
                  }
                  placeholder="123"
                  className="h-11 rounded-xl"
                />
              </div>
            </div>
          )}

          <Button
            className="mt-8 w-full"
            size="lg"
            variant="ember"
            onClick={pay}
            disabled={paying}
          >
            {paying ? "กำลังชำระ…" : `ยืนยันชำระ ${thb(booking.total)}`}
          </Button>
        </div>
      </div>
    </PageShell>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3 border-b border-forest-900/8 py-2">
      <span className="text-stone-600">{label}</span>
      <span className="font-medium text-forest-900">{value}</span>
    </div>
  );
}

export default function PaymentPage() {
  return (
    <Suspense
      fallback={
        <div className="grid min-h-screen place-items-center">กำลังโหลด…</div>
      }
    >
      <PaymentInner />
    </Suspense>
  );
}
