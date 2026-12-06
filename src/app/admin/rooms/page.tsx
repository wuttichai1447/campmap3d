"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { BedDouble, Pencil, Plus, Trash2, Users } from "lucide-react";
import { AdminShell } from "@/components/layout/admin-shell";
import {
  CampSelect,
  Field,
  PageTitle,
  Panel,
  selectClass,
  useAdminCamp,
} from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { ROOM_STATUS_LABEL, thb } from "@/lib/format";
import type { Room, RoomStatus } from "@/lib/types";

interface RoomForm {
  id?: string;
  name: string;
  bedType: string;
  baseGuests: number;
  maxGuests: number;
  price: number;
  extraGuestFee: number;
  description: string;
  amenities: string;
  images: string;
  status: RoomStatus;
  sortOrder: number;
}

const EMPTY: RoomForm = {
  name: "",
  bedType: "เตียงคู่",
  baseGuests: 2,
  maxGuests: 3,
  price: 1500,
  extraGuestFee: 300,
  description: "",
  amenities: "แอร์, ห้องน้ำในตัว, น้ำอุ่น, Wi-Fi",
  images: "",
  status: "ACTIVE",
  sortOrder: 0,
};

const STATUS_CLASS: Record<RoomStatus, string> = {
  ACTIVE: "bg-moss-500/15 text-forest-800",
  MAINTENANCE: "bg-ember-500/15 text-ember-600",
  HIDDEN: "bg-stone-500/15 text-stone-600",
};

export default function AdminRoomsPage() {
  const { camps, campId, setCampId, ready, reloadCamps } = useAdminCamp();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<RoomForm>(EMPTY);
  const [saving, setSaving] = useState(false);

  const reload = useCallback(async () => {
    if (campId) setRooms(await api.admin.listRooms(campId));
  }, [campId]);

  useEffect(() => {
    if (ready) void reload();
  }, [ready, reload]);

  const edit = (r?: Room) => {
    setForm(
      r
        ? {
            id: r.id,
            name: r.name,
            bedType: r.bedType,
            baseGuests: r.baseGuests,
            maxGuests: r.maxGuests,
            price: r.price,
            extraGuestFee: r.extraGuestFee,
            description: r.description,
            amenities: r.amenities.join(", "),
            images: r.images.join("\n"),
            status: r.status,
            sortOrder: r.sortOrder,
          }
        : { ...EMPTY, name: `ห้อง ${rooms.length + 1}`, sortOrder: rooms.length + 1 },
    );
    setOpen(true);
  };

  const save = async () => {
    setSaving(true);
    try {
      await api.admin.saveRoom({
        id: form.id,
        campingSiteId: campId,
        name: form.name,
        bedType: form.bedType,
        baseGuests: form.baseGuests,
        maxGuests: form.maxGuests,
        price: form.price,
        extraGuestFee: form.extraGuestFee,
        description: form.description,
        amenities: form.amenities.split(",").map((s) => s.trim()).filter(Boolean),
        images: form.images.split(/\s+/).map((s) => s.trim()).filter(Boolean),
        status: form.status,
        sortOrder: form.sortOrder,
      });
      toast.success("บันทึกห้องแล้ว");
      setOpen(false);
      void reload();
      void reloadCamps();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "บันทึกไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (r: Room) => {
    if (!window.confirm(`ลบ ${r.name}?`)) return;
    const res = await api.admin.deleteRoom(r.id);
    toast.success(res.hidden ? "ห้องนี้มีประวัติการจอง จึงซ่อนไว้แทนการลบ" : "ลบห้องแล้ว");
    void reload();
  };

  const num = (key: keyof RoomForm) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: Number(e.target.value) || 0 }));

  return (
    <AdminShell>
      <PageTitle eyebrow="Rooms" title="จัดการห้องพัก">
        <CampSelect camps={camps} value={campId} onChange={setCampId} />
        <Button variant="ember" onClick={() => edit()} disabled={!campId}>
          <Plus />
          เพิ่มห้อง
        </Button>
      </PageTitle>

      <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {rooms.map((r) => (
          <Panel key={r.id} className="overflow-hidden p-0">
            <div className="relative aspect-[16/9] bg-paper-200">
              {r.images[0] && (
                <Image src={r.images[0]} alt={r.name} fill className="object-cover" sizes="400px" />
              )}
              <Badge className={`absolute left-3 top-3 rounded-full hover:bg-inherit ${STATUS_CLASS[r.status]}`}>
                {ROOM_STATUS_LABEL[r.status]}
              </Badge>
            </div>
            <div className="space-y-2 p-4">
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-display text-xl text-forest-900">{r.name}</h2>
                <p className="font-display text-xl text-forest-900">{thb(r.price)}</p>
              </div>
              <p className="flex flex-wrap gap-3 text-xs text-stone-600">
                <span className="inline-flex items-center gap-1">
                  <BedDouble className="size-3.5" />
                  {r.bedType}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Users className="size-3.5" />
                  {r.baseGuests}–{r.maxGuests} คน
                </span>
                {r.extraGuestFee > 0 && <span>คนเพิ่ม {thb(r.extraGuestFee)}/คืน</span>}
              </p>
              {r.amenities.length > 0 && (
                <p className="text-xs text-stone-500">{r.amenities.join(" · ")}</p>
              )}
              <div className="flex gap-2 pt-1">
                <Button size="sm" variant="outline" onClick={() => edit(r)}>
                  <Pencil />
                  แก้ไข
                </Button>
                <Button size="sm" variant="ghost" onClick={() => remove(r)}>
                  <Trash2 />
                </Button>
              </div>
            </div>
          </Panel>
        ))}
        {!rooms.length && ready && (
          <Panel className="col-span-full py-12 text-center text-stone-600">
            ที่พักนี้ยังไม่มีห้องพัก — กด “เพิ่มห้อง” เพื่อเริ่มขายห้องพัก
          </Panel>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92vh] overflow-y-auto rounded-3xl sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{form.id ? "แก้ไขห้อง" : "เพิ่มห้องพัก"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="ชื่อห้อง">
                <Input
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className="rounded-xl"
                />
              </Field>
              <Field label="ประเภทเตียง">
                <Input
                  value={form.bedType}
                  onChange={(e) => setForm((f) => ({ ...f, bedType: e.target.value }))}
                  className="rounded-xl"
                  placeholder="เตียงคู่ / 2 เตียงเดี่ยว"
                />
              </Field>
            </div>
            <div className="grid gap-3 sm:grid-cols-4">
              <Field label="ราคา/คืน (บาท)">
                <Input type="number" min={0} value={form.price} onChange={num("price")} className="rounded-xl" />
              </Field>
              <Field label="รวมในราคา (คน)">
                <Input type="number" min={1} value={form.baseGuests} onChange={num("baseGuests")} className="rounded-xl" />
              </Field>
              <Field label="สูงสุด (คน)">
                <Input type="number" min={1} value={form.maxGuests} onChange={num("maxGuests")} className="rounded-xl" />
              </Field>
              <Field label="คนเพิ่ม/คืน">
                <Input type="number" min={0} value={form.extraGuestFee} onChange={num("extraGuestFee")} className="rounded-xl" />
              </Field>
            </div>
            <Field label="รายละเอียด">
              <Textarea
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                className="min-h-20 rounded-xl"
                placeholder="เช่น ห้องติดลำธาร มีระเบียงส่วนตัว"
              />
            </Field>
            <Field label="สิ่งอำนวยความสะดวก" hint="คั่นด้วยเครื่องหมายจุลภาค ( , )">
              <Input
                value={form.amenities}
                onChange={(e) => setForm((f) => ({ ...f, amenities: e.target.value }))}
                className="rounded-xl"
              />
            </Field>
            <Field label="ลิงก์รูปภาพ" hint="วางลิงก์รูป 1 บรรทัดต่อ 1 รูป รูปแรกเป็นรูปหน้าปก">
              <Textarea
                value={form.images}
                onChange={(e) => setForm((f) => ({ ...f, images: e.target.value }))}
                className="min-h-20 rounded-xl font-mono text-xs"
                placeholder="https://..."
              />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="สถานะ">
                <select
                  value={form.status}
                  onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as RoomStatus }))}
                  className={selectClass}
                >
                  {(["ACTIVE", "MAINTENANCE", "HIDDEN"] as const).map((s) => (
                    <option key={s} value={s}>
                      {ROOM_STATUS_LABEL[s]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="ลำดับการแสดง">
                <Input type="number" value={form.sortOrder} onChange={num("sortOrder")} className="rounded-xl" />
              </Field>
            </div>
            <Button variant="ember" onClick={save} disabled={saving}>
              {saving ? "กำลังบันทึก…" : "บันทึก"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}
