"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { toast } from "sonner";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signIn } from "next-auth/react";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("demo@campmap.app");
  const [password, setPassword] = useState("camp1234");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await signIn("credentials", {
      email,
      password,
      redirect: false,
    });
    if (!res || res.error) {
      toast.error("อีเมลหรือรหัสผ่านไม่ถูกต้อง");
      return;
    }
    toast.success("เข้าสู่ระบบแล้ว");
    router.push(params.get("next") || "/dashboard");
    router.refresh();
  };

  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-forest-950 lg:block">
        <div className="absolute inset-0 topo opacity-40" />
        <div className="relative flex h-full flex-col justify-between p-10 text-paper-50">
          <Logo tone="light" />
          <div>
            <p className="eyebrow text-moss-400">Welcome back</p>
            <h1 className="mt-3 max-w-md font-display text-4xl font-semibold leading-tight">
              กลับมาเลือกจุดกางเต็นท์บนแผนที่ 3D ได้เลย
            </h1>
          </div>
          <p className="text-sm text-paper-100/50">
            Demo · demo@campmap.app / camp1234 · admin@campmap.app / admin1234
          </p>
        </div>
      </div>

      <div className="flex items-center justify-center bg-paper-100 px-6 py-12">
        <div className="w-full max-w-md">
          <div className="lg:hidden">
            <Logo />
          </div>
          <h1 className="mt-8 font-display text-3xl font-semibold text-forest-900 lg:mt-0">
            เข้าสู่ระบบ
          </h1>
          <p className="mt-2 text-sm text-stone-600">
            ยังไม่มีบัญชี?{" "}
            <Link href="/register" className="text-ember-600 underline-offset-2 hover:underline">
              สมัครสมาชิก
            </Link>
          </p>

          <form onSubmit={submit} className="mt-8 space-y-4">
            <div className="space-y-1.5">
              <Label>อีเมล</Label>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-12 rounded-xl"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>รหัสผ่าน</Label>
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-12 rounded-xl"
                required
              />
            </div>
            <Button type="submit" size="lg" className="w-full" variant="ember">
              Login
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
