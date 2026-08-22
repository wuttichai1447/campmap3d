"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { AdminShell } from "@/components/layout/admin-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { api } from "@/lib/api";
import { thb } from "@/lib/format";
import type { CampingSite } from "@/lib/types";

export default function AdminCampsPage() {
  const [camps, setCamps] = useState<CampingSite[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<CampingSite | null>(null);
  const [form, setForm] = useState({
    name: "",
    nameEn: "",
    province: "",
    district: "",
    priceFrom: 600,
    tagline: "",
  });

  const reload = async () => setCamps(await api.listCamps());

  useEffect(() => {
    reload();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: "",
      nameEn: "",
      province: "เชียงใหม่",
      district: "",
      priceFrom: 600,
      tagline: "",
    });
    setOpen(true);
  };

  const openEdit = (c: CampingSite) => {
    setEditing(c);
    setForm({
      name: c.name,
      nameEn: c.nameEn,
      province: c.province,
      district: c.district,
      priceFrom: c.priceFrom,
      tagline: c.tagline,
    });
    setOpen(true);
  };

  const save = async () => {
    if (!form.name || !form.nameEn) {
      toast.error("กรอกชื่อลานให้ครบ");
      return;
    }
    if (editing) {
      await api.upsertCamp({
        ...editing,
        ...form,
      });
      toast.success("อัปเดตลานแล้ว");
    } else {
      const id = `camp-${Date.now().toString(36)}`;
      const template = camps[0];
      await api.upsertCamp({
        ...template,
        id,
        slug: id,
        name: form.name,
        nameEn: form.nameEn,
        province: form.province,
        district: form.district,
        priceFrom: form.priceFrom,
        tagline: form.tagline || "ลานกางเต็นท์ใหม่",
        description: form.tagline || "ลานกางเต็นท์ใหม่จาก CampMap 3D",
        address: `${form.district} ${form.province}`,
        rating: 5,
        reviewCount: 0,
      });
      toast.success("เพิ่มลานแล้ว");
    }
    setOpen(false);
    reload();
  };

  return (
    <AdminShell>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow text-moss-600">Camps</p>
          <h1 className="mt-2 font-display text-3xl font-semibold text-forest-900">
            จัดการลานกางเต็นท์
          </h1>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button variant="ember" onClick={openCreate}>
              <Plus className="size-4" />
              เพิ่มลาน
            </Button>
          </DialogTrigger>
          <DialogContent className="rounded-3xl sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>
                {editing ? "แก้ไขลาน" : "เพิ่มลานกางเต็นท์"}
              </DialogTitle>
            </DialogHeader>
            <div className="grid gap-3 py-2">
              {(
                [
                  ["name", "ชื่อภาษาไทย"],
                  ["nameEn", "ชื่อภาษาอังกฤษ"],
                  ["province", "จังหวัด"],
                  ["district", "อำเภอ"],
                  ["tagline", "คำโปรย"],
                ] as const
              ).map(([key, label]) => (
                <div key={key} className="space-y-1.5">
                  <Label>{label}</Label>
                  <Input
                    value={form[key]}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, [key]: e.target.value }))
                    }
                    className="rounded-xl"
                  />
                </div>
              ))}
              <div className="space-y-1.5">
                <Label>ราคาเริ่มต้น</Label>
                <Input
                  type="number"
                  value={form.priceFrom}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      priceFrom: Number(e.target.value) || 0,
                    }))
                  }
                  className="rounded-xl"
                />
              </div>
              <Button onClick={save} variant="ember">
                บันทึก
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="mt-8 space-y-3">
        {camps.map((c) => (
          <div
            key={c.id}
            className="grid gap-4 rounded-3xl border border-forest-900/8 bg-paper-50 p-4 shadow-soft sm:grid-cols-[120px_1fr_auto] sm:items-center"
          >
            <div className="relative aspect-[4/3] overflow-hidden rounded-2xl sm:h-24 sm:aspect-auto">
              <Image src={c.images[0]} alt={c.name} fill className="object-cover" sizes="120px" />
            </div>
            <div>
              <h2 className="font-display text-xl text-forest-900">{c.name}</h2>
              <p className="text-sm text-stone-600">
                {c.district}, {c.province} · เริ่ม {thb(c.priceFrom)}
              </p>
              <p className="text-xs text-stone-500">{c.nameEn}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild size="sm" variant="outline">
                <Link href={`/admin/editor/${c.slug}`}>
                  <Pencil className="size-3.5" />
                  3D Editor
                </Link>
              </Button>
              <Button size="sm" variant="ghost" onClick={() => openEdit(c)}>
                แก้ไข
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={async () => {
                  await api.deleteCamp(c.id);
                  toast.success("ลบลานแล้ว");
                  reload();
                }}
              >
                <Trash2 className="size-3.5" />
              </Button>
            </div>
          </div>
        ))}
      </div>
    </AdminShell>
  );
}
