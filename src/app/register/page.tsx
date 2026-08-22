"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";
import { signIn } from "next-auth/react";

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
  });
  const [submitting, setSubmitting] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.register(form);
      const res = await signIn("credentials", {
        email: form.email,
        password: form.password,
        redirect: false,
      });
      if (res?.error) {
        toast.success("สมัครแล้ว — กรุณาเข้าสู่ระบบ");
        router.push("/login");
        return;
      }
      toast.success("สมัครสมาชิกสำเร็จ");
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "สมัครไม่สำเร็จ");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-svh place-items-center bg-paper-100 px-6 py-12">
      <div className="w-full max-w-md rounded-[1.75rem] border border-forest-900/8 bg-paper-50 p-8 shadow-lift">
        <Logo />
        <h1 className="mt-6 font-display text-3xl font-semibold text-forest-900">
          สมัครสมาชิก
        </h1>
        <p className="mt-2 text-sm text-stone-600">
          มีบัญชีแล้ว?{" "}
          <Link href="/login" className="text-ember-600 hover:underline">
            เข้าสู่ระบบ
          </Link>
        </p>
        <form onSubmit={submit} className="mt-8 space-y-4">
          {(
            [
              ["name", "ชื่อ-นามสกุล", "text"],
              ["email", "อีเมล", "email"],
              ["phone", "เบอร์โทร", "tel"],
              ["password", "รหัสผ่าน", "password"],
            ] as const
          ).map(([key, label, type]) => (
            <div key={key} className="space-y-1.5">
              <Label>{label}</Label>
              <Input
                type={type}
                value={form[key]}
                onChange={(e) =>
                  setForm((f) => ({ ...f, [key]: e.target.value }))
                }
                className="h-12 rounded-xl"
                required={key !== "phone"}
              />
            </div>
          ))}
          <Button type="submit" size="lg" className="w-full" variant="ember" disabled={submitting}>
            {submitting ? "กำลังสมัคร…" : "Register"}
          </Button>
        </form>
      </div>
    </div>
  );
}
