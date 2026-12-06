"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { PageShell } from "@/components/layout/page-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { EquipmentPicker } from "@/components/camp/equipment-picker";
import { api } from "@/lib/api";
import { resolveEquipmentLines, sumEquipment } from "@/lib/data/equipment";
import {
  SERVICE_FEE,
  formatDate,
  nightsBetween,
  thb,
} from "@/lib/format";
import { quotePlots, quoteRoom } from "@/lib/pricing";
import { useAppStore } from "@/lib/store";
import { useSession } from "@/components/providers/session-provider";
import type { StayInfo } from "@/lib/types";

export default function CheckoutPage() {
  const router = useRouter();
  const { user } = useSession();
  const draft = useAppStore((s) => s.draft);
  const patchDraft = useAppStore((s) => s.patchDraft);
  const setEquipmentQty = useAppStore((s) => s.setEquipmentQty);

  const [name, setName] = useState(draft?.contact?.name || user?.name || "");
  const [phone, setPhone] = useState(
    draft?.contact?.phone || user?.phone || "",
  );
  const [email, setEmail] = useState(
    draft?.contact?.email || user?.email || "",
  );
  const [note, setNote] = useState(draft?.contact?.note || "");
  const [submitting, setSubmitting] = useState(false);
  const [stay, setStay] = useState<StayInfo | null>(null);

  const isRoom = draft?.kind === "ROOM";
  const campId = draft?.campId;

  useEffect(() => {
    if (!campId) return;
    api.getStayInfo(campId).then(setStay).catch(() => setStay(null));
  }, [campId]);

  const roomQuotes = useMemo(() => {
    if (!draft || !isRoom || !stay) return [];
    const ratePlan = stay.ratePlans.find((p) => p.id === draft.ratePlanId) ?? null;
    return (draft.rooms ?? []).flatMap((r) => {
      const room = stay.rooms.find((x) => x.id === r.id);
      if (!room) return [];
      return [
        {
          name: r.name,
          quote: quoteRoom({
            room,
            guests: r.guests,
            checkIn: draft.checkIn,
            checkOut: draft.checkOut,
            seasons: stay.seasons,
            ratePlan,
          }),
        },
      ];
    });
  }, [draft, isRoom, stay]);

  const hasUnits = isRoom ? Boolean(draft?.rooms?.length) : Boolean(draft?.plots.length);
  if (!draft || !hasUnits) {
    return (
      <PageShell>
        <div className="container py-24 text-center">
          <h1 className="font-display text-3xl text-forest-900">
            ยังไม่ได้เลือกห้องพักหรือพื้นที่
          </h1>
          <p className="mt-2 text-stone-600">
            กลับไปเลือกห้องพัก หรือจุดกางเต็นท์บนแผนที่ 3D ก่อนดำเนินการจอง
          </p>
          <Button asChild className="mt-6">
            <Link href="/search">ไปค้นหาที่พัก</Link>
          </Button>
        </div>
      </PageShell>
    );
  }

  const nights = nightsBetween(draft.checkIn, draft.checkOut);
  const plotQuote = quotePlots(
    draft.plots,
    draft.checkIn,
    draft.checkOut,
    stay?.seasons ?? [],
  );
  const ratePlanName =
    stay?.ratePlans.find((p) => p.id === draft.ratePlanId)?.name ?? "แพ็กเกจ";
  const unitSubtotal = isRoom
    ? roomQuotes.reduce((s, q) => s + q.quote.price, 0)
    : plotQuote.subtotal;
  const planTotal = roomQuotes.reduce((s, q) => s + q.quote.ratePlanTotal, 0);
  const equipment = draft.equipment ?? [];
  const equipmentLines = resolveEquipmentLines(equipment, nights);
  const equipmentTotal = sumEquipment(equipment, nights);
  const total = unitSubtotal + planTotal + equipmentTotal + SERVICE_FEE;
  const pricesReady = !isRoom || roomQuotes.length === (draft.rooms?.length ?? 0);

  const confirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast.error("กรุณาเข้าสู่ระบบก่อนจอง");
      router.push("/login?next=/checkout");
      return;
    }
    if (!name.trim() || !phone.trim() || !email.trim()) {
      toast.error("กรอกข้อมูลผู้จองให้ครบ");
      return;
    }
    setSubmitting(true);
    patchDraft({
      contact: { name, phone, email, note: note || undefined },
    });
    try {
      const booking = await api.createBooking({
        campingSiteId: draft.campId,
        kind: isRoom ? "ROOM" : "CAMPING",
        plotIds: isRoom ? [] : draft.plots.map((p) => p.id),
        rooms: isRoom
          ? (draft.rooms ?? []).map((r) => ({ id: r.id, guests: r.guests }))
          : [],
        ratePlanId: isRoom ? draft.ratePlanId : null,
        checkIn: draft.checkIn,
        checkOut: draft.checkOut,
        guests: draft.guests,
        tents: draft.tents,
        equipment,
        contact: { name, phone, email, note: note || undefined },
      });
      toast.success("สร้างการจองแล้ว — ไปชำระเงิน");
      router.push(`/checkout/payment?booking=${booking.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "ไม่สามารถสร้างการจองได้");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageShell>
      <div className="container grid gap-10 py-10 lg:grid-cols-[1fr_380px]">
        <div>
          <p className="eyebrow text-moss-600">Checkout</p>
          <h1 className="mt-2 font-display text-4xl font-semibold text-forest-900">
            ยืนยันการจอง
          </h1>
          <p className="mt-2 text-stone-600">
            ตรวจสอบรายละเอียด แล้วกรอกข้อมูลผู้จองก่อนชำระเงิน
          </p>

          <form onSubmit={confirm} className="mt-8 space-y-5 rounded-[1.75rem] border border-forest-900/8 bg-paper-50 p-6 shadow-soft">
            <h2 className="font-display text-xl text-forest-900">
              ข้อมูลผู้จอง
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="ชื่อ-นามสกุล">
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-11 rounded-xl"
                  required
                />
              </Field>
              <Field label="เบอร์โทร">
                <Input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="h-11 rounded-xl"
                  required
                />
              </Field>
              <Field label="อีเมล">
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-11 rounded-xl"
                  required
                />
              </Field>
            </div>
            <Field label="หมายเหตุ (ถ้ามี)">
              <Textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="min-h-24 rounded-xl"
                placeholder={
                  isRoom
                    ? "เช่น มาถึงดึก / ขอเตียงเสริม / แพ้อาหาร"
                    : "เช่น มาถึงดึก / ต้องการปลั๊กไฟใกล้แปลง"
                }
              />
            </Field>
            <Button
              type="submit"
              size="lg"
              variant="ember"
              className="w-full sm:w-auto"
              disabled={submitting || !pricesReady}
            >
              {submitting ? "กำลังสร้างการจอง…" : "ยืนยันการจอง"}
            </Button>
          </form>

          {!isRoom && (
            <div className="mt-8 rounded-[1.75rem] border border-forest-900/8 bg-paper-50 p-6 shadow-soft">
              <EquipmentPicker
                selected={equipment}
                nights={nights}
                onChange={setEquipmentQty}
              />
            </div>
          )}
        </div>

        <aside className="h-fit rounded-[1.75rem] border border-forest-900/10 bg-paper-50 p-6 shadow-lift lg:sticky lg:top-24">
          <div className="relative mb-4 aspect-[16/10] overflow-hidden rounded-2xl bg-paper-200">
            {draft.campImage && (
              <Image
                src={draft.campImage}
                alt={draft.campName}
                fill
                className="object-cover"
                sizes="380px"
              />
            )}
          </div>
          <h2 className="font-display text-2xl text-forest-900">
            {draft.campName}
          </h2>
          <p className="text-sm text-stone-600">{draft.province}</p>

          <dl className="mt-5 space-y-2.5 text-sm">
            <Row
              label={isRoom ? "ห้องพัก" : "พื้นที่"}
              value={
                isRoom
                  ? (draft.rooms ?? []).map((r) => r.name).join(", ")
                  : draft.plots.map((p) => p.name).join(", ")
              }
            />
            {isRoom && draft.ratePlanId && <Row label="แพ็กเกจ" value={ratePlanName} />}
            <Row label="Check-in" value={formatDate(draft.checkIn)} />
            <Row label="Check-out" value={formatDate(draft.checkOut)} />
            <Row label="จำนวนคืน" value={`${nights} คืน`} />
            <Row label="ผู้เข้าพัก" value={`${draft.guests} คน`} />
            {!isRoom && <Row label="เต็นท์" value={`${draft.tents} หลัง`} />}
          </dl>

          <div className="mt-5 space-y-2 border-t border-forest-900/10 pt-4 text-sm">
            {isRoom ? (
              roomQuotes.map((q) => (
                <Row
                  key={q.quote.roomId}
                  label={`${q.name} (${q.quote.guests} คน × ${q.quote.nights} คืน)`}
                  value={thb(q.quote.price)}
                />
              ))
            ) : (
              <Row
                label={`พื้นที่ (${thb(plotQuote.pricePerNight)} × ${nights})${
                  plotQuote.seasonNames.length ? ` · ${plotQuote.seasonNames.join(", ")}` : ""
                }`}
                value={thb(plotQuote.subtotal)}
              />
            )}
            {planTotal > 0 && <Row label={ratePlanName} value={thb(planTotal)} />}
            {equipmentLines.map((line) => (
              <Row
                key={line.id}
                label={`${line.name} ×${line.qty}`}
                value={thb(line.lineTotal)}
              />
            ))}
            <Row label="ค่าบริการ" value={thb(SERVICE_FEE)} />
            <div className="flex items-center justify-between pt-2 text-base font-semibold text-forest-900">
              <span>ยอดรวม</span>
              <span className="font-display text-2xl">
                {pricesReady ? thb(total) : "…"}
              </span>
            </div>
          </div>

          <Button asChild variant="outline" className="mt-5 w-full">
            <Link
              href={
                isRoom ? `/camp/${draft.campId}/rooms` : `/camp/${draft.campId}/map`
              }
            >
              {isRoom ? "แก้ไขห้องพัก" : "แก้ไขพื้นที่"}
            </Link>
          </Button>
        </aside>
      </div>
    </PageShell>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5 sm:col-span-2 first:sm:col-span-1 [&:nth-child(2)]:sm:col-span-1">
      <Label className="text-xs uppercase tracking-wider text-stone-500">
        {label}
      </Label>
      {children}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="text-stone-600">{label}</dt>
      <dd className="text-right font-medium text-forest-900">{value}</dd>
    </div>
  );
}
