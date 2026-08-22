"use client";

import { useState } from "react";
import { toast } from "sonner";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSession } from "@/components/providers/session-provider";
import { api } from "@/lib/api";
import { useSession as useNextAuthSession } from "next-auth/react";

export default function ProfilePage() {
  const { user } = useSession();
  const { update } = useNextAuthSession();
  const [form, setForm] = useState({
    name: user?.name ?? "",
    phone: user?.phone ?? "",
    email: user?.email ?? "",
  });
  const [saving, setSaving] = useState(false);

  return (
    <DashboardShell>
      <p className="eyebrow text-moss-600">Profile</p>
      <h1 className="mt-2 font-display text-3xl font-semibold text-forest-900">
        โปรไฟล์
      </h1>

      <form
        className="mt-8 max-w-lg space-y-4 rounded-3xl border border-forest-900/8 bg-paper-50 p-6 shadow-soft"
        onSubmit={async (e) => {
          e.preventDefault();
          setSaving(true);
          try {
            await api.updateProfile(form);
            await update({
              name: form.name,
              phone: form.phone,
              email: form.email,
            });
            toast.success("บันทึกโปรไฟล์แล้ว");
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "บันทึกไม่สำเร็จ");
          } finally {
            setSaving(false);
          }
        }}
      >
        {(
          [
            ["name", "ชื่อ"],
            ["phone", "เบอร์โทร"],
            ["email", "อีเมล"],
          ] as const
        ).map(([key, label]) => (
          <div key={key} className="space-y-1.5">
            <Label>{label}</Label>
            <Input
              value={form[key]}
              onChange={(e) =>
                setForm((f) => ({ ...f, [key]: e.target.value }))
              }
              className="h-11 rounded-xl"
            />
          </div>
        ))}
        <p className="text-xs text-stone-500">บทบาท: {user?.role}</p>
        <Button type="submit" variant="ember" disabled={saving}>
          {saving ? "กำลังบันทึก…" : "บันทึก"}
        </Button>
      </form>
    </DashboardShell>
  );
}
