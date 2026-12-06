"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AdminShell } from "@/components/layout/admin-shell";
import {
  CampSelect,
  Field,
  PageTitle,
  Panel,
  useAdminCamp,
} from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { isValidPromptPayId, promptPayPayload, qrImageUrl } from "@/lib/promptpay";

interface SettingsForm {
  promptPayId: string;
  bankName: string;
  bankAccountName: string;
  bankAccountNo: string;
  contactPhone: string;
  lineId: string;
  checkIn: string;
  checkOut: string;
}

export default function AdminSettingsPage() {
  const { camps, campId, camp, setCampId, reloadCamps } = useAdminCamp();
  const [form, setForm] = useState<SettingsForm | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!camp) return;
    setForm({
      promptPayId: camp.payment?.promptPayId ?? "",
      bankName: camp.payment?.bankName ?? "",
      bankAccountName: camp.payment?.bankAccountName ?? "",
      bankAccountNo: camp.payment?.bankAccountNo ?? "",
      contactPhone: camp.contactPhone ?? "",
      lineId: camp.lineId ?? "",
      checkIn: camp.checkIn,
      checkOut: camp.checkOut,
    });
  }, [camp]);

  const promptPayOk = !form?.promptPayId || isValidPromptPayId(form.promptPayId);

  const save = async () => {
    if (!camp || !form) return;
    if (!promptPayOk) {
      toast.error("พร้อมเพย์ต้องเป็นเบอร์มือถือ 10 หลัก หรือเลขบัตร/เลขผู้เสียภาษี 13 หลัก");
      return;
    }
    setSaving(true);
    try {
      await api.upsertCamp({
        ...camp,
        checkIn: form.checkIn,
        checkOut: form.checkOut,
        contactPhone: form.contactPhone,
        lineId: form.lineId,
        payment: {
          promptPayId: form.promptPayId.replace(/[^\d]/g, ""),
          bankName: form.bankName,
          bankAccountName: form.bankAccountName,
          bankAccountNo: form.bankAccountNo,
        },
      });
      await reloadCamps();
      toast.success("บันทึกการตั้งค่าแล้ว");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "บันทึกไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  };

  const set = (key: keyof SettingsForm) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => (f ? { ...f, [key]: e.target.value } : f));

  return (
    <AdminShell>
      <PageTitle eyebrow="Settings" title="ตั้งค่าที่พัก">
        <CampSelect camps={camps} value={campId} onChange={setCampId} />
      </PageTitle>

      {form && (
        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
          <div className="space-y-6">
            <Panel>
              <h2 className="font-display text-xl text-forest-900">รับชำระเงิน</h2>
              <p className="text-sm text-stone-600">
                ลูกค้าจะโอนเข้าบัญชีนี้แล้วแนบสลิป ระบบจะกันห้องไว้จนกว่าแอดมินตรวจสลิป
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <Field
                  label="พร้อมเพย์ (เบอร์มือถือ หรือ เลขบัตร/เลขผู้เสียภาษี)"
                  hint={promptPayOk ? undefined : "รูปแบบไม่ถูกต้อง"}
                  className="sm:col-span-2"
                >
                  <Input value={form.promptPayId} onChange={set("promptPayId")} className="rounded-xl" />
                </Field>
                <Field label="ธนาคาร">
                  <Input
                    value={form.bankName}
                    onChange={set("bankName")}
                    placeholder="เช่น กสิกรไทย"
                    className="rounded-xl"
                  />
                </Field>
                <Field label="เลขบัญชี">
                  <Input value={form.bankAccountNo} onChange={set("bankAccountNo")} className="rounded-xl" />
                </Field>
                <Field label="ชื่อบัญชี" className="sm:col-span-2">
                  <Input value={form.bankAccountName} onChange={set("bankAccountName")} className="rounded-xl" />
                </Field>
              </div>
            </Panel>

            <Panel>
              <h2 className="font-display text-xl text-forest-900">ติดต่อและเวลาเข้าพัก</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <Field label="เบอร์โทรที่พัก">
                  <Input value={form.contactPhone} onChange={set("contactPhone")} className="rounded-xl" />
                </Field>
                <Field label="LINE ID">
                  <Input value={form.lineId} onChange={set("lineId")} className="rounded-xl" />
                </Field>
                <Field label="เวลาเช็คอิน">
                  <Input type="time" value={form.checkIn} onChange={set("checkIn")} className="rounded-xl" />
                </Field>
                <Field label="เวลาเช็คเอาท์">
                  <Input type="time" value={form.checkOut} onChange={set("checkOut")} className="rounded-xl" />
                </Field>
              </div>
            </Panel>

            <Button variant="ember" size="lg" onClick={save} disabled={saving}>
              {saving ? "กำลังบันทึก…" : "บันทึกการตั้งค่า"}
            </Button>
          </div>

          <Panel className="h-fit text-center">
            <p className="text-sm font-medium text-forest-900">ตัวอย่าง QR ที่ลูกค้าจะเห็น</p>
            {form.promptPayId && promptPayOk ? (
              <>
                <img
                  src={qrImageUrl(promptPayPayload(form.promptPayId, 1), 220)}
                  alt="PromptPay preview"
                  width={220}
                  height={220}
                  className="mx-auto mt-3 rounded-2xl border border-forest-900/10 bg-white p-3"
                />
                <p className="mt-2 text-xs text-stone-500">
                  ทดลองสแกนด้วยแอปธนาคาร ยอด 1 บาท ชื่อบัญชีต้องตรงกับเจ้าของที่พัก
                </p>
              </>
            ) : (
              <p className="mt-3 text-sm text-stone-500">กรอกพร้อมเพย์เพื่อดูตัวอย่าง</p>
            )}
          </Panel>
        </div>
      )}
    </AdminShell>
  );
}
