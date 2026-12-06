"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  ImageUp,
  QrCode,
} from "lucide-react";
import { toast } from "sonner";
import { PageShell } from "@/components/layout/page-shell";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { DEMO_PAYMENT, bookingUnits, thb } from "@/lib/format";
import { compressImage } from "@/lib/image";
import { isValidPromptPayId, promptPayPayload, qrImageUrl } from "@/lib/promptpay";
import type { Booking, CampingSite, PaymentMethod } from "@/lib/types";
import { cn } from "@/lib/utils";

function PaymentInner() {
  const params = useSearchParams();
  const router = useRouter();
  const bookingId = params.get("booking") ?? "";

  const [booking, setBooking] = useState<Booking | null>(null);
  const [camp, setCamp] = useState<CampingSite | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [method, setMethod] = useState<PaymentMethod | null>(null);
  const [slip, setSlip] = useState<string>("");
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    if (!bookingId) {
      setLoaded(true);
      return;
    }
    (async () => {
      try {
        const b = await api.getBooking(bookingId);
        setBooking(b);
        setCamp(await api.getCamp(b.campingSiteId));
      } catch {
        setBooking(null);
      }
      setLoaded(true);
    })();
  }, [bookingId]);

  const pay = camp?.payment ?? {};
  const hasPromptPay = Boolean(pay.promptPayId && isValidPromptPayId(pay.promptPayId));
  const hasBank = Boolean(pay.bankAccountNo);
  const methods = useMemo(() => {
    const list: [PaymentMethod, string, typeof QrCode][] = [];
    if (hasPromptPay) list.push(["QR", "PromptPay QR", QrCode]);
    if (hasBank) list.push(["TRANSFER", "โอนผ่านบัญชีธนาคาร", Building2]);
    if (DEMO_PAYMENT) list.push(["CARD", "ชำระทันที (โหมดทดลอง)", CreditCard]);
    return list;
  }, [hasPromptPay, hasBank]);

  useEffect(() => {
    if (!method && methods.length) setMethod(methods[0][0]);
  }, [methods, method]);

  const qrUrl = useMemo(() => {
    if (!booking || !hasPromptPay) return "";
    return qrImageUrl(promptPayPayload(pay.promptPayId!, booking.total), 260);
  }, [booking, hasPromptPay, pay.promptPayId]);

  if (!loaded) {
    return <div className="grid min-h-screen place-items-center">กำลังโหลด…</div>;
  }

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

  if (booking.status !== "PENDING") {
    const verifying = booking.status === "VERIFYING";
    return (
      <PageShell>
        <div className="container max-w-xl py-16 text-center">
          <div className="mx-auto grid size-16 place-items-center rounded-full bg-moss-500/15 text-moss-600">
            {verifying ? <Clock className="size-8" /> : <CheckCircle2 className="size-8" />}
          </div>
          <h1 className="mt-6 font-display text-3xl text-forest-900">
            {verifying
              ? "ส่งสลิปแล้ว — รอเจ้าหน้าที่ตรวจสอบ"
              : booking.status === "CANCELLED"
                ? "การจองนี้ถูกยกเลิกแล้ว"
                : "ชำระเงินเรียบร้อยแล้ว"}
          </h1>
          {verifying && (
            <p className="mt-2 text-stone-600">
              ห้องพัก/พื้นที่ถูกกันไว้ให้คุณแล้ว เราจะยืนยันการจองเมื่อตรวจสลิปเสร็จ
            </p>
          )}
          <Button asChild className="mt-6" variant="ember">
            <Link href={`/booking/${booking.id}`}>ดูรายละเอียดการจอง</Link>
          </Button>
        </div>
      </PageShell>
    );
  }

  const onSlip = async (file?: File) => {
    if (!file) return;
    try {
      setSlip(await compressImage(file));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "อัปโหลดรูปไม่สำเร็จ");
    }
  };

  const submit = async () => {
    if (!method) return;
    if (method !== "CARD" && !slip) {
      toast.error("แนบสลิปการโอนก่อนยืนยัน");
      return;
    }
    setPaying(true);
    try {
      await api.createPayment(booking.id, method, method === "CARD" ? undefined : slip);
      toast.success(method === "CARD" ? "ชำระเงินสำเร็จ" : "ส่งสลิปแล้ว รอตรวจสอบ");
      router.push(`/booking/${booking.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "ชำระเงินไม่สำเร็จ");
    } finally {
      setPaying(false);
    }
  };

  const rejected = booking.payment?.status === "FAILED";

  return (
    <PageShell>
      <div className="container max-w-3xl py-10">
        <p className="eyebrow text-moss-600">Payment</p>
        <h1 className="mt-2 font-display text-4xl font-semibold text-forest-900">
          ชำระเงิน
        </h1>
        <p className="mt-2 text-stone-600">
          {booking.code} · {booking.campName} · {bookingUnits(booking)} · ยอด{" "}
          <span className="font-semibold text-forest-900">{thb(booking.total)}</span>
        </p>
        <p className="mt-1 text-xs text-stone-500">
          กรุณาชำระภายใน 30 นาที ระบบจะกันห้องพัก/พื้นที่ไว้ให้ระหว่างนี้
        </p>

        {rejected && (
          <div className="mt-6 rounded-2xl border border-status-booked/30 bg-status-booked/10 p-4 text-sm text-status-booked">
            สลิปก่อนหน้าไม่ผ่านการตรวจสอบ
            {booking.payment?.note ? `: ${booking.payment.note}` : ""} — กรุณาแนบสลิปใหม่
          </div>
        )}

        {methods.length === 0 ? (
          <div className="mt-8 rounded-[1.75rem] border border-forest-900/8 bg-paper-50 p-6 text-center shadow-soft">
            <p className="font-medium text-forest-900">
              ที่พักยังไม่ได้ตั้งค่าช่องทางชำระเงินออนไลน์
            </p>
            <p className="mt-2 text-sm text-stone-600">
              ติดต่อที่พักเพื่อชำระเงิน
              {camp?.contactPhone ? ` · โทร ${camp.contactPhone}` : ""}
              {camp?.lineId ? ` · LINE ${camp.lineId}` : ""} แจ้งรหัส {booking.code}
            </p>
          </div>
        ) : (
          <>
            <div className="mt-8 grid gap-3 sm:grid-cols-3">
              {methods.map(([key, label, Icon]) => (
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
                    alt="PromptPay QR"
                    className="rounded-2xl border border-forest-900/10 bg-white p-3"
                    width={260}
                    height={260}
                  />
                  <p className="mt-4 text-sm text-stone-600">
                    สแกนด้วยแอปธนาคาร ยอด {thb(booking.total)} จะขึ้นอัตโนมัติ
                  </p>
                  <p className="text-xs text-stone-500">พร้อมเพย์ {pay.promptPayId}</p>
                </div>
              )}

              {method === "TRANSFER" && (
                <div className="space-y-1 text-sm">
                  <Row label="ธนาคาร" value={pay.bankName ?? "-"} />
                  <Row label="ชื่อบัญชี" value={pay.bankAccountName ?? "-"} />
                  <Row label="เลขบัญชี" value={pay.bankAccountNo ?? "-"} />
                  <Row label="จำนวนเงิน" value={thb(booking.total)} />
                </div>
              )}

              {method === "CARD" && (
                <p className="rounded-xl bg-paper-200/70 p-3 text-sm text-stone-600">
                  โหมดทดลองสำหรับสาธิตระบบ — ไม่มีการตัดเงินจริง การจองจะถูกยืนยันทันที
                </p>
              )}

              {method && method !== "CARD" && (
                <div className="mt-6 border-t border-forest-900/8 pt-5">
                  <p className="text-sm font-medium text-forest-900">แนบสลิปการโอน</p>
                  <label className="mt-3 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-forest-900/25 bg-paper-100 p-5 text-sm text-stone-600 hover:border-forest-800/40">
                    {slip ? (
                      <img src={slip} alt="สลิป" className="max-h-72 rounded-xl" />
                    ) : (
                      <>
                        <ImageUp className="size-6" />
                        แตะเพื่อเลือกรูปสลิป
                      </>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => onSlip(e.target.files?.[0])}
                    />
                  </label>
                </div>
              )}

              <Button
                className="mt-6 w-full"
                size="lg"
                variant="ember"
                onClick={submit}
                disabled={paying || !method}
              >
                {paying
                  ? "กำลังส่ง…"
                  : method === "CARD"
                    ? `ยืนยันชำระ ${thb(booking.total)}`
                    : "ส่งสลิปเพื่อยืนยันการจอง"}
              </Button>
            </div>
          </>
        )}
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
