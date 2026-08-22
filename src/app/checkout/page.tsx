"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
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
import { useAppStore } from "@/lib/store";
import { useSession } from "@/components/providers/session-provider";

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

  if (!draft || !draft.plots.length) {
    return (
      <PageShell>
        <div className="container py-24 text-center">
          <h1 className="font-display text-3xl text-forest-900">
            ยังไม่ได้เลือกพื้นที่
          </h1>
          <p className="mt-2 text-stone-600">
            กลับไปเลือกจุดกางเต็นท์บนแผนที่ 3D ก่อนดำเนินการจอง
          </p>
          <Button asChild className="mt-6">
            <Link href="/search">ไปค้นหาลาน</Link>
          </Button>
        </div>
      </PageShell>
    );
  }

  const nights = nightsBetween(draft.checkIn, draft.checkOut);
  const pricePerNight = draft.plots.reduce((s, p) => s + p.price, 0);
  const plotSubtotal = pricePerNight * nights;
  const equipment = draft.equipment ?? [];
  const equipmentLines = resolveEquipmentLines(equipment, nights);
  const equipmentTotal = sumEquipment(equipment, nights);
  const subtotal = plotSubtotal + equipmentTotal;
  const total = subtotal + SERVICE_FEE;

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
        plotIds: draft.plots.map((p) => p.id),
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
                placeholder="เช่น มาถึงดึก / ต้องการปลั๊กไฟใกล้แปลง"
              />
            </Field>
            <Button
              type="submit"
              size="lg"
              variant="ember"
              className="w-full sm:w-auto"
              disabled={submitting}
            >
              {submitting ? "กำลังสร้างการจอง…" : "ยืนยันการจอง"}
            </Button>
          </form>

          <div className="mt-8 rounded-[1.75rem] border border-forest-900/8 bg-paper-50 p-6 shadow-soft">
            <EquipmentPicker
              selected={equipment}
              nights={nights}
              onChange={setEquipmentQty}
            />
          </div>
        </div>

        <aside className="h-fit rounded-[1.75rem] border border-forest-900/10 bg-paper-50 p-6 shadow-lift lg:sticky lg:top-24">
          <div className="relative mb-4 aspect-[16/10] overflow-hidden rounded-2xl">
            <Image
              src={draft.campImage}
              alt={draft.campName}
              fill
              className="object-cover"
              sizes="380px"
            />
          </div>
          <h2 className="font-display text-2xl text-forest-900">
            {draft.campName}
          </h2>
          <p className="text-sm text-stone-600">{draft.province}</p>

          <dl className="mt-5 space-y-2.5 text-sm">
            <Row
              label="พื้นที่"
              value={draft.plots.map((p) => p.name).join(", ")}
            />
            <Row label="Check-in" value={formatDate(draft.checkIn)} />
            <Row label="Check-out" value={formatDate(draft.checkOut)} />
            <Row label="จำนวนคืน" value={`${nights} คืน`} />
            <Row label="ผู้เข้าพัก" value={`${draft.guests} คน`} />
            <Row label="เต็นท์" value={`${draft.tents} หลัง`} />
          </dl>

          <div className="mt-5 space-y-2 border-t border-forest-900/10 pt-4 text-sm">
            <Row
              label={`พื้นที่ (${thb(pricePerNight)} × ${nights})`}
              value={thb(plotSubtotal)}
            />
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
              <span className="font-display text-2xl">{thb(total)}</span>
            </div>
          </div>

          <Button asChild variant="outline" className="mt-5 w-full">
            <Link href={`/camp/${draft.campId}/map`}>แก้ไขพื้นที่</Link>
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
