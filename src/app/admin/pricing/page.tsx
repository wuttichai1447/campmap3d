"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Pencil, Plus, Trash2 } from "lucide-react";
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
import { Switch } from "@/components/ui/switch";
import { api } from "@/lib/api";
import { addDays, formatDate, thb, todayISO } from "@/lib/format";
import { applyPercent } from "@/lib/pricing";
import type { PriceTarget, RatePlan, Room, SeasonRate } from "@/lib/types";

const TARGET_LABEL: Record<PriceTarget, string> = {
  ALL: "ห้องพักและลานเต็นท์",
  ROOM: "เฉพาะห้องพัก",
  PLOT: "เฉพาะลานเต็นท์",
};

type PlanForm = Omit<RatePlan, "id" | "campingSiteId"> & { id?: string };
type SeasonForm = Omit<SeasonRate, "id" | "campingSiteId"> & { id?: string };

export default function AdminPricingPage() {
  const { camps, campId, setCampId, ready } = useAdminCamp();
  const [plans, setPlans] = useState<RatePlan[]>([]);
  const [seasons, setSeasons] = useState<SeasonRate[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [plan, setPlan] = useState<PlanForm | null>(null);
  const [season, setSeason] = useState<SeasonForm | null>(null);
  const [saving, setSaving] = useState(false);

  const reload = useCallback(async () => {
    if (!campId) return;
    const [p, s, r] = await Promise.all([
      api.admin.listRatePlans(campId),
      api.admin.listSeasons(campId),
      api.admin.listRooms(campId),
    ]);
    setPlans(p);
    setSeasons(s);
    setRooms(r);
  }, [campId]);

  useEffect(() => {
    if (ready) void reload();
  }, [ready, reload]);

  const sampleRoom = rooms.find((r) => r.status === "ACTIVE") ?? rooms[0];

  const savePlan = async () => {
    if (!plan) return;
    setSaving(true);
    try {
      await api.admin.saveRatePlan({ ...plan, campingSiteId: campId });
      toast.success("บันทึกแพ็กเกจแล้ว");
      setPlan(null);
      void reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "บันทึกไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  };

  const saveSeason = async () => {
    if (!season) return;
    setSaving(true);
    try {
      await api.admin.saveSeason({ ...season, campingSiteId: campId });
      toast.success("บันทึกช่วงราคาแล้ว");
      setSeason(null);
      void reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "บันทึกไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell>
      <PageTitle eyebrow="Pricing" title="ราคา แพ็กเกจ และโปรโมชั่น">
        <CampSelect camps={camps} value={campId} onChange={setCampId} />
      </PageTitle>

      <Panel className="mt-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-xl text-forest-900">แพ็กเกจห้องพัก</h2>
            <p className="text-sm text-stone-600">
              ราคาบวกเพิ่มจากค่าห้อง ต่อห้อง เช่น อาหารเช้า หรือทริปพาเที่ยว
            </p>
          </div>
          <Button
            variant="ember"
            size="sm"
            disabled={!campId}
            onClick={() =>
              setPlan({
                name: "",
                description: "",
                pricePerNight: 0,
                pricePerStay: 0,
                active: true,
                sortOrder: plans.length + 1,
              })
            }
          >
            <Plus />
            เพิ่มแพ็กเกจ
          </Button>
        </div>
        <ul className="mt-4 divide-y divide-forest-900/8">
          {plans.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="font-medium text-forest-900">
                  {p.name}{" "}
                  {!p.active && (
                    <Badge variant="outline" className="ml-1 rounded-full">
                      ปิดใช้งาน
                    </Badge>
                  )}
                </p>
                <p className="text-xs text-stone-600">
                  {p.pricePerNight || p.pricePerStay
                    ? [
                        p.pricePerNight ? `+${thb(p.pricePerNight)}/ห้อง/คืน` : "",
                        p.pricePerStay ? `+${thb(p.pricePerStay)}/ห้อง/ครั้ง` : "",
                      ]
                        .filter(Boolean)
                        .join(" · ")
                    : "ไม่บวกเพิ่ม"}
                  {sampleRoom &&
                    ` · ตัวอย่าง ${sampleRoom.name} 1 คืน = ${thb(
                      sampleRoom.price + p.pricePerNight + p.pricePerStay,
                    )}`}
                </p>
                {p.description && <p className="text-xs text-stone-500">{p.description}</p>}
              </div>
              <div className="flex gap-1">
                <Button size="sm" variant="outline" onClick={() => setPlan({ ...p })}>
                  <Pencil />
                  แก้ไข
                </Button>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  onClick={async () => {
                    if (!window.confirm(`ลบแพ็กเกจ ${p.name}?`)) return;
                    await api.admin.deleteRatePlan(p.id);
                    void reload();
                  }}
                >
                  <Trash2 />
                </Button>
              </div>
            </li>
          ))}
          {!plans.length && (
            <li className="py-6 text-sm text-stone-500">
              ยังไม่มีแพ็กเกจ — ลูกค้าจะจองแบบห้องพักอย่างเดียว
            </li>
          )}
        </ul>
      </Panel>

      <Panel className="mt-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-xl text-forest-900">ราคาตามฤดูกาล / โปรโมชั่น</h2>
            <p className="text-sm text-stone-600">
              ปรับราคาเป็นเปอร์เซ็นต์ตามช่วงวันที่ เช่น Green Season ลด 15% หรือวันหยุดยาวเพิ่ม 20%
            </p>
          </div>
          <Button
            variant="ember"
            size="sm"
            disabled={!campId}
            onClick={() =>
              setSeason({
                name: "",
                startDate: todayISO(),
                endDate: addDays(todayISO(), 30),
                target: "ALL",
                percent: -10,
                active: true,
              })
            }
          >
            <Plus />
            เพิ่มช่วงราคา
          </Button>
        </div>
        <ul className="mt-4 divide-y divide-forest-900/8">
          {seasons.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="font-medium text-forest-900">
                  {s.name}{" "}
                  <Badge
                    className={`ml-1 rounded-full hover:bg-inherit ${
                      s.percent < 0
                        ? "bg-moss-500/15 text-forest-800"
                        : "bg-ember-500/15 text-ember-600"
                    }`}
                  >
                    {s.percent > 0 ? "+" : ""}
                    {s.percent}%
                  </Badge>
                  {!s.active && (
                    <Badge variant="outline" className="ml-1 rounded-full">
                      ปิดใช้งาน
                    </Badge>
                  )}
                </p>
                <p className="text-xs text-stone-600">
                  {formatDate(s.startDate)} – {formatDate(s.endDate)} · {TARGET_LABEL[s.target]}
                  {sampleRoom &&
                    s.target !== "PLOT" &&
                    ` · ${sampleRoom.name} ${thb(sampleRoom.price)} → ${thb(
                      applyPercent(sampleRoom.price, s.percent),
                    )}`}
                </p>
              </div>
              <div className="flex gap-1">
                <Button size="sm" variant="outline" onClick={() => setSeason({ ...s })}>
                  <Pencil />
                  แก้ไข
                </Button>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  onClick={async () => {
                    if (!window.confirm(`ลบช่วงราคา ${s.name}?`)) return;
                    await api.admin.deleteSeason(s.id);
                    void reload();
                  }}
                >
                  <Trash2 />
                </Button>
              </div>
            </li>
          ))}
          {!seasons.length && (
            <li className="py-6 text-sm text-stone-500">ยังไม่มีช่วงราคาพิเศษ — ใช้ราคาปกติทุกวัน</li>
          )}
        </ul>
        <p className="mt-3 text-xs text-stone-500">
          ถ้าช่วงวันที่ทับกัน ระบบใช้ช่วงที่เริ่มก่อน · ราคาฤดูกาลไม่มีผลกับค่าแพ็กเกจและค่าคนเพิ่ม
        </p>
      </Panel>

      <Dialog open={Boolean(plan)} onOpenChange={(o) => !o && setPlan(null)}>
        <DialogContent className="rounded-3xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{plan?.id ? "แก้ไขแพ็กเกจ" : "เพิ่มแพ็กเกจ"}</DialogTitle>
          </DialogHeader>
          {plan && (
            <div className="grid gap-3 py-2">
              <Field label="ชื่อแพ็กเกจ">
                <Input
                  value={plan.name}
                  onChange={(e) => setPlan({ ...plan, name: e.target.value })}
                  placeholder="เช่น พร้อมอาหารเช้า"
                  className="rounded-xl"
                />
              </Field>
              <Field label="รายละเอียด">
                <Input
                  value={plan.description}
                  onChange={(e) => setPlan({ ...plan, description: e.target.value })}
                  className="rounded-xl"
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="บวกเพิ่ม / ห้อง / คืน">
                  <Input
                    type="number"
                    min={0}
                    value={plan.pricePerNight}
                    onChange={(e) => setPlan({ ...plan, pricePerNight: Number(e.target.value) || 0 })}
                    className="rounded-xl"
                  />
                </Field>
                <Field label="บวกเพิ่ม / ห้อง / ครั้ง">
                  <Input
                    type="number"
                    min={0}
                    value={plan.pricePerStay}
                    onChange={(e) => setPlan({ ...plan, pricePerStay: Number(e.target.value) || 0 })}
                    className="rounded-xl"
                  />
                </Field>
              </div>
              <div className="grid grid-cols-2 items-end gap-3">
                <Field label="ลำดับ">
                  <Input
                    type="number"
                    value={plan.sortOrder}
                    onChange={(e) => setPlan({ ...plan, sortOrder: Number(e.target.value) || 0 })}
                    className="rounded-xl"
                  />
                </Field>
                <label className="flex h-10 items-center gap-2 text-sm">
                  <Switch
                    checked={plan.active}
                    onCheckedChange={(v) => setPlan({ ...plan, active: v })}
                  />
                  เปิดขาย
                </label>
              </div>
              <Button variant="ember" onClick={savePlan} disabled={saving}>
                บันทึก
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(season)} onOpenChange={(o) => !o && setSeason(null)}>
        <DialogContent className="rounded-3xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{season?.id ? "แก้ไขช่วงราคา" : "เพิ่มช่วงราคา"}</DialogTitle>
          </DialogHeader>
          {season && (
            <div className="grid gap-3 py-2">
              <Field label="ชื่อ">
                <Input
                  value={season.name}
                  onChange={(e) => setSeason({ ...season, name: e.target.value })}
                  placeholder="เช่น Green Season / ปีใหม่"
                  className="rounded-xl"
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="คืนแรก">
                  <Input
                    type="date"
                    value={season.startDate}
                    onChange={(e) => setSeason({ ...season, startDate: e.target.value })}
                    className="rounded-xl"
                  />
                </Field>
                <Field label="คืนสุดท้าย">
                  <Input
                    type="date"
                    value={season.endDate}
                    onChange={(e) => setSeason({ ...season, endDate: e.target.value })}
                    className="rounded-xl"
                  />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="ปรับราคา (%)" hint="ติดลบ = ลดราคา">
                  <Input
                    type="number"
                    value={season.percent}
                    onChange={(e) => setSeason({ ...season, percent: Number(e.target.value) || 0 })}
                    className="rounded-xl"
                  />
                </Field>
                <Field label="ใช้กับ">
                  <select
                    value={season.target}
                    onChange={(e) => setSeason({ ...season, target: e.target.value as PriceTarget })}
                    className={selectClass}
                  >
                    {(["ALL", "ROOM", "PLOT"] as const).map((t) => (
                      <option key={t} value={t}>
                        {TARGET_LABEL[t]}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <Switch
                  checked={season.active}
                  onCheckedChange={(v) => setSeason({ ...season, active: v })}
                />
                เปิดใช้งาน
              </label>
              <Button variant="ember" onClick={saveSeason} disabled={saving}>
                บันทึก
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}
