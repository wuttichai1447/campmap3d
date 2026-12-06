"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, selectClass } from "@/components/admin/ui";
import { api } from "@/lib/api";
import {
  BOOKING_SOURCE_LABEL,
  addDays,
  nightsBetween,
  thb,
  todayISO,
} from "@/lib/format";
import { quotePlots, quoteRoom } from "@/lib/pricing";
import type {
  Booking,
  BookingKind,
  BookingSource,
  CampingPlot,
  PlotAvailability,
  StayInfo,
} from "@/lib/types";
import { cn } from "@/lib/utils";

export interface ManualBookingPrefill {
  kind?: BookingKind;
  unitId?: string;
  checkIn?: string;
}

type PayMode = "CASH" | "TRANSFER" | "CONFIRMED" | "PENDING";

const PAY_MODES: [PayMode, string][] = [
  ["CASH", "รับเงินสดแล้ว"],
  ["TRANSFER", "รับโอนแล้ว"],
  ["CONFIRMED", "ยืนยัน (จ่ายทีหลัง)"],
  ["PENDING", "รอชำระ"],
];

export function ManualBookingDialog({
  campId,
  open,
  onOpenChange,
  prefill,
  onCreated,
}: {
  campId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  prefill?: ManualBookingPrefill;
  onCreated: (b: Booking) => void;
}) {
  const today = todayISO();
  const [kind, setKind] = useState<BookingKind>("ROOM");
  const [checkIn, setCheckIn] = useState(today);
  const [checkOut, setCheckOut] = useState(addDays(today, 1));
  const [stay, setStay] = useState<StayInfo | null>(null);
  const [plots, setPlots] = useState<CampingPlot[]>([]);
  const [plotAvail, setPlotAvail] = useState<Record<string, PlotAvailability["status"]>>({});
  const [rooms, setRooms] = useState<Record<string, number>>({});
  const [plotIds, setPlotIds] = useState<string[]>([]);
  const [guests, setGuests] = useState(2);
  const [ratePlanId, setRatePlanId] = useState<string>("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [source, setSource] = useState<BookingSource>("WALK_IN");
  const [pay, setPay] = useState<PayMode>("CASH");
  const [adminNote, setAdminNote] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const start = prefill?.checkIn ?? today;
    setCheckIn(start);
    setCheckOut(addDays(start, 1));
    setRooms({});
    setPlotIds([]);
    setName("");
    setPhone("");
    setEmail("");
    setAdminNote("");
    setPay("CASH");
    setSource("WALK_IN");
    if (prefill?.kind) setKind(prefill.kind);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open || !campId || checkOut <= checkIn) return;
    (async () => {
      const [s, p, a] = await Promise.all([
        api.getStayInfo(campId, checkIn, checkOut),
        api.getPlots(campId),
        api.getAvailability(campId, checkIn, checkOut),
      ]);
      setStay(s);
      setPlots(p);
      setPlotAvail(Object.fromEntries(a.map((x) => [x.plotId, x.status])));
      setRatePlanId((cur) => cur || s.ratePlans[0]?.id || "");
      if (!prefill?.kind) setKind(s.rooms.length ? "ROOM" : "CAMPING");
      if (prefill?.unitId) {
        const room = s.rooms.find((r) => r.id === prefill.unitId && r.available);
        if (room) setRooms({ [room.id]: room.baseGuests });
        else if (p.some((x) => x.id === prefill.unitId)) setPlotIds([prefill.unitId]);
      }
    })().catch(() => toast.error("โหลดข้อมูลห้องว่างไม่สำเร็จ"));
  }, [open, campId, checkIn, checkOut, prefill?.kind, prefill?.unitId]);

  const ratePlan = stay?.ratePlans.find((p) => p.id === ratePlanId) ?? null;
  const nights = nightsBetween(checkIn, checkOut);

  const total = useMemo(() => {
    if (!stay) return 0;
    if (kind === "ROOM") {
      return Object.entries(rooms).reduce((sum, [id, g]) => {
        const room = stay.rooms.find((r) => r.id === id);
        if (!room) return sum;
        const q = quoteRoom({ room, guests: g, checkIn, checkOut, seasons: stay.seasons, ratePlan });
        return sum + q.price + q.ratePlanTotal;
      }, 0);
    }
    const chosen = plots.filter((p) => plotIds.includes(p.id));
    return quotePlots(chosen, checkIn, checkOut, stay.seasons).subtotal;
  }, [stay, kind, rooms, plots, plotIds, checkIn, checkOut, ratePlan]);

  const save = async () => {
    if (!name.trim() || !phone.trim()) {
      toast.error("กรอกชื่อและเบอร์โทรลูกค้า");
      return;
    }
    setSaving(true);
    try {
      const b = await api.admin.createBooking({
        campingSiteId: campId,
        kind,
        rooms: kind === "ROOM" ? Object.entries(rooms).map(([id, g]) => ({ id, guests: g })) : [],
        plotIds: kind === "CAMPING" ? plotIds : [],
        ratePlanId: kind === "ROOM" ? ratePlanId || null : null,
        checkIn,
        checkOut,
        guests: kind === "ROOM" ? Object.values(rooms).reduce((s, g) => s + g, 0) : guests,
        tents: kind === "CAMPING" ? plotIds.length : 0,
        contact: { name, phone, email },
        source,
        status: pay === "PENDING" ? "PENDING" : "CONFIRMED",
        paidWith: pay === "CASH" || pay === "TRANSFER" ? pay : null,
        adminNote: adminNote || undefined,
      });
      toast.success(`บันทึกการจอง ${b.code} แล้ว`);
      onCreated(b);
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "บันทึกไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  };

  const hasRooms = (stay?.rooms.length ?? 0) > 0;
  const hasPlots = plots.length > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-3xl sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>เพิ่มการจอง (Walk-in / โทร / LINE)</DialogTitle>
        </DialogHeader>

        <div className="grid gap-4 py-2">
          {hasRooms && hasPlots && (
            <div className="flex gap-2">
              {(["ROOM", "CAMPING"] as const).map((k) => (
                <Button
                  key={k}
                  size="sm"
                  variant={kind === k ? "default" : "outline"}
                  onClick={() => setKind(k)}
                >
                  {k === "ROOM" ? "ห้องพัก" : "ลานกางเต็นท์"}
                </Button>
              ))}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="เช็คอิน">
              <Input
                type="date"
                value={checkIn}
                onChange={(e) => {
                  const v = e.target.value;
                  if (!v) return;
                  setCheckIn(v);
                  if (checkOut <= v) setCheckOut(addDays(v, 1));
                }}
                className="rounded-xl"
              />
            </Field>
            <Field label="เช็คเอาท์">
              <Input
                type="date"
                min={addDays(checkIn, 1)}
                value={checkOut}
                onChange={(e) => e.target.value && setCheckOut(e.target.value)}
                className="rounded-xl"
              />
            </Field>
            <Field label="จำนวนคืน">
              <p className="flex h-10 items-center text-sm text-forest-900">{nights} คืน</p>
            </Field>
          </div>

          {kind === "ROOM" ? (
            <>
              <Field label="เลือกห้อง (แสดงเฉพาะห้องที่เปิดขาย)">
                <div className="grid gap-2 sm:grid-cols-2">
                  {stay?.rooms.map((r) => {
                    const chosen = r.id in rooms;
                    return (
                      <div
                        key={r.id}
                        className={cn(
                          "flex items-center justify-between gap-2 rounded-2xl border p-3 text-sm",
                          chosen ? "border-moss-500 bg-moss-500/10" : "border-forest-900/10",
                          !r.available && "opacity-50",
                        )}
                      >
                        <button
                          type="button"
                          disabled={!r.available}
                          onClick={() =>
                            setRooms((cur) => {
                              const next = { ...cur };
                              if (chosen) delete next[r.id];
                              else next[r.id] = r.baseGuests;
                              return next;
                            })
                          }
                          className="flex-1 text-left"
                        >
                          <span className="font-medium text-forest-900">{r.name}</span>
                          <span className="block text-xs text-stone-500">
                            {r.available ? `${thb(r.price)}/คืน` : "ไม่ว่าง"}
                          </span>
                        </button>
                        {chosen && (
                          <select
                            value={rooms[r.id]}
                            onChange={(e) =>
                              setRooms((cur) => ({ ...cur, [r.id]: Number(e.target.value) }))
                            }
                            className="h-8 rounded-lg border border-forest-900/15 bg-paper-50 px-1 text-xs"
                          >
                            {Array.from({ length: r.maxGuests }, (_, i) => i + 1).map((n) => (
                              <option key={n} value={n}>
                                {n} คน
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    );
                  })}
                </div>
              </Field>
              {(stay?.ratePlans.length ?? 0) > 0 && (
                <Field label="แพ็กเกจ">
                  <select
                    value={ratePlanId}
                    onChange={(e) => setRatePlanId(e.target.value)}
                    className={selectClass}
                  >
                    {stay?.ratePlans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
            </>
          ) : (
            <>
              <Field label="เลือกแปลง">
                <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto">
                  {plots.map((p) => {
                    const free = plotAvail[p.id] === "AVAILABLE";
                    const chosen = plotIds.includes(p.id);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        disabled={!free}
                        onClick={() =>
                          setPlotIds((cur) =>
                            chosen ? cur.filter((x) => x !== p.id) : [...cur, p.id],
                          )
                        }
                        className={cn(
                          "rounded-full border px-3 py-1 text-xs",
                          chosen
                            ? "border-forest-800 bg-forest-800 text-paper-50"
                            : free
                              ? "border-forest-900/15 hover:border-forest-800/40"
                              : "border-transparent bg-paper-200 text-stone-400 line-through",
                        )}
                      >
                        {p.name}
                      </button>
                    );
                  })}
                </div>
              </Field>
              <Field label="จำนวนคน">
                <Input
                  type="number"
                  min={1}
                  value={guests}
                  onChange={(e) => setGuests(Math.max(1, Number(e.target.value) || 1))}
                  className="w-32 rounded-xl"
                />
              </Field>
            </>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="ชื่อลูกค้า">
              <Input value={name} onChange={(e) => setName(e.target.value)} className="rounded-xl" />
            </Field>
            <Field label="เบอร์โทร">
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} className="rounded-xl" />
            </Field>
            <Field label="อีเมล (ไม่บังคับ)">
              <Input value={email} onChange={(e) => setEmail(e.target.value)} className="rounded-xl" />
            </Field>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="ช่องทางที่ลูกค้าจอง">
              <select
                value={source}
                onChange={(e) => setSource(e.target.value as BookingSource)}
                className={selectClass}
              >
                {(["WALK_IN", "PHONE", "LINE", "FACEBOOK", "OTHER"] as const).map((s) => (
                  <option key={s} value={s}>
                    {BOOKING_SOURCE_LABEL[s]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="สถานะการชำระ">
              <select
                value={pay}
                onChange={(e) => setPay(e.target.value as PayMode)}
                className={selectClass}
              >
                {PAY_MODES.map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <Field label="บันทึกภายใน">
            <Textarea
              value={adminNote}
              onChange={(e) => setAdminNote(e.target.value)}
              className="min-h-16 rounded-xl"
              placeholder="เช่น มัดจำ 500 บาท / ขอห้องติดลำธาร"
            />
          </Field>

          <div className="flex items-center justify-between gap-3 border-t border-forest-900/10 pt-4">
            <p className="text-sm text-stone-600">
              ยอดรวม <span className="font-display text-2xl text-forest-900">{thb(total)}</span>
              <span className="ml-1 text-xs">(ไม่มีค่าบริการ)</span>
            </p>
            <Button variant="ember" onClick={save} disabled={saving}>
              {saving ? "กำลังบันทึก…" : "บันทึกการจอง"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
