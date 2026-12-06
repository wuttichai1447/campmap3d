"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, Lock, Plus, Trash2 } from "lucide-react";
import { AdminShell } from "@/components/layout/admin-shell";
import { BookingDetailSheet } from "@/components/admin/booking-detail-sheet";
import {
  ManualBookingDialog,
  type ManualBookingPrefill,
} from "@/components/admin/manual-booking-dialog";
import {
  CampSelect,
  Field,
  PageTitle,
  Panel,
  selectClass,
  useAdminCamp,
} from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { api, type CalendarData } from "@/lib/api";
import { addDays, formatDate, formatDateShort, thb, todayISO } from "@/lib/format";
import type { Booking, BookingKind, BookingStatus, DateBlock } from "@/lib/types";
import { cn } from "@/lib/utils";

const WEEKDAY = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];

const CELL_CLASS: Record<BookingStatus, string> = {
  PENDING: "bg-ember-500/80 text-paper-50",
  VERIFYING: "bg-sky-500/80 text-paper-50",
  CONFIRMED: "bg-moss-600 text-paper-50",
  COMPLETED: "bg-stone-400 text-paper-50",
  CANCELLED: "bg-transparent",
};

export default function AdminCalendarPage() {
  const { camps, campId, setCampId, ready } = useAdminCamp();
  const [from, setFrom] = useState(todayISO());
  const [days, setDays] = useState(14);
  const [view, setView] = useState<BookingKind>("ROOM");
  const [data, setData] = useState<CalendarData | null>(null);
  const [selected, setSelected] = useState<Booking | null>(null);
  const [manual, setManual] = useState<ManualBookingPrefill | null>(null);
  const [blockOpen, setBlockOpen] = useState(false);

  const reload = useCallback(async () => {
    if (!campId) return;
    const d = await api.admin.calendar(campId, from, days);
    setData(d);
    setView((v) =>
      v === "ROOM" && !d.rooms.length && d.plots.length
        ? "CAMPING"
        : v === "CAMPING" && !d.plots.length && d.rooms.length
          ? "ROOM"
          : v,
    );
  }, [campId, from, days]);

  useEffect(() => {
    if (ready) void reload();
  }, [ready, reload]);

  const dates = useMemo(
    () => Array.from({ length: days }, (_, i) => addDays(from, i)),
    [from, days],
  );

  const units =
    view === "ROOM"
      ? (data?.rooms ?? []).map((r) => ({
          id: r.id,
          name: r.name,
          sub: r.status === "MAINTENANCE" ? "ปิดซ่อม" : thb(r.price),
          closed: r.status === "MAINTENANCE",
        }))
      : (data?.plots ?? []).map((p) => ({
          id: p.id,
          name: p.name,
          sub: `โซน ${p.zone}`,
          closed: p.status === "MAINTENANCE",
        }));

  const bookingAt = (unitId: string, date: string) =>
    data?.bookings.find(
      (b) =>
        (view === "ROOM" ? b.roomIds : b.plotIds).includes(unitId) &&
        b.checkIn <= date &&
        date < b.checkOut,
    );

  const blockAt = (unitId: string, date: string) =>
    data?.blocks.find(
      (bl) =>
        bl.startDate <= date &&
        date < bl.endDate &&
        ((!bl.roomId && !bl.plotId) ||
          (view === "ROOM" ? bl.roomId === unitId : bl.plotId === unitId)),
    );

  const occupied = (date: string) =>
    units.filter((u) => bookingAt(u.id, date)).length;

  const openBooking = async (id: string) => {
    try {
      setSelected(await api.getBooking(id));
    } catch {
      toast.error("เปิดการจองไม่สำเร็จ");
    }
  };

  const removeBlock = async (bl: DateBlock) => {
    if (!window.confirm(`เปิดให้จองอีกครั้ง (${formatDate(bl.startDate)} – ${formatDate(bl.endDate)})?`)) return;
    await api.admin.deleteBlock(bl.id);
    toast.success("ยกเลิกการปิดแล้ว");
    void reload();
  };

  const unitName = (bl: DateBlock) =>
    bl.roomId
      ? (data?.rooms.find((r) => r.id === bl.roomId)?.name ?? "ห้อง")
      : bl.plotId
        ? `แปลง ${data?.plots.find((p) => p.id === bl.plotId)?.name ?? ""}`
        : "ทั้งที่พัก";

  return (
    <AdminShell>
      <PageTitle eyebrow="Calendar" title="ปฏิทินห้องว่าง">
        <CampSelect camps={camps} value={campId} onChange={setCampId} />
        <Button variant="outline" onClick={() => setBlockOpen(true)} disabled={!campId}>
          <Lock />
          ปิดห้อง/ปิดวัน
        </Button>
        <Button variant="ember" onClick={() => setManual({ kind: view })} disabled={!campId}>
          <Plus />
          เพิ่มการจอง
        </Button>
      </PageTitle>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <Button size="icon-sm" variant="outline" onClick={() => setFrom(addDays(from, -7))}>
          <ChevronLeft />
        </Button>
        <Input
          type="date"
          value={from}
          onChange={(e) => e.target.value && setFrom(e.target.value)}
          className="h-9 w-40 rounded-full"
        />
        <Button size="icon-sm" variant="outline" onClick={() => setFrom(addDays(from, 7))}>
          <ChevronRight />
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setFrom(todayISO())}>
          วันนี้
        </Button>
        <select
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
          className={cn(selectClass, "h-9 w-auto rounded-full")}
        >
          <option value={7}>7 วัน</option>
          <option value={14}>14 วัน</option>
          <option value={31}>31 วัน</option>
        </select>
        {data && data.rooms.length > 0 && data.plots.length > 0 && (
          <div className="ml-auto flex gap-1">
            {(["ROOM", "CAMPING"] as const).map((k) => (
              <Button
                key={k}
                size="sm"
                variant={view === k ? "default" : "outline"}
                onClick={() => setView(k)}
              >
                {k === "ROOM" ? `ห้องพัก (${data.rooms.length})` : `แปลงเต็นท์ (${data.plots.length})`}
              </Button>
            ))}
          </div>
        )}
      </div>

      <Panel className="mt-4 overflow-x-auto p-0">
        <table className="w-full table-fixed border-collapse text-xs" style={{ minWidth: 144 + days * 56 }}>
          <thead>
            <tr>
              <th className="sticky left-0 z-10 w-36 border-b border-r border-forest-900/10 bg-paper-50 p-2 text-left font-medium text-stone-600">
                {view === "ROOM" ? "ห้อง" : "แปลง"}
              </th>
              {dates.map((d) => {
                const day = new Date(`${d}T00:00:00`).getDay();
                const weekend = day === 0 || day === 6;
                return (
                  <th
                    key={d}
                    className={cn(
                      "min-w-12 border-b border-forest-900/10 p-1.5 text-center font-normal",
                      weekend ? "bg-ember-500/5 text-ember-600" : "text-stone-600",
                      d === todayISO() && "bg-moss-500/15",
                    )}
                  >
                    <div>{WEEKDAY[day]}</div>
                    <div className="font-medium text-forest-900">{formatDateShort(d)}</div>
                    <div className="text-[10px] text-stone-500">
                      {occupied(d)}/{units.length}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {units.map((u) => (
              <tr key={u.id}>
                <td className="sticky left-0 z-10 border-b border-r border-forest-900/10 bg-paper-50 p-2">
                  <p className="font-medium text-forest-900">{u.name}</p>
                  <p className={cn("text-[10px]", u.closed ? "text-status-booked" : "text-stone-500")}>
                    {u.sub}
                  </p>
                </td>
                {dates.map((d) => {
                  const b = bookingAt(u.id, d);
                  const bl = !b ? blockAt(u.id, d) : undefined;
                  const first = b && (b.checkIn === d || d === from);
                  return (
                    <td
                      key={d}
                      className={cn("h-11 border-b border-forest-900/5", b ? "px-0 py-0.5" : "p-0.5")}
                    >
                      {b ? (
                        <button
                          type="button"
                          onClick={() => openBooking(b.id)}
                          title={`${b.code} · ${b.contactName}`}
                          className={cn(
                            "h-full w-full truncate px-1 text-left text-[11px]",
                            CELL_CLASS[b.status],
                            b.checkIn === d && "rounded-l-lg",
                            addDays(d, 1) === b.checkOut && "rounded-r-lg",
                            b.checkedInAt && "ring-2 ring-inset ring-forest-900/40",
                          )}
                        >
                          {first ? b.contactName : ""}
                        </button>
                      ) : bl ? (
                        <button
                          type="button"
                          onClick={() => removeBlock(bl)}
                          title={bl.reason || "ปิด"}
                          className="h-full w-full rounded-md bg-[repeating-linear-gradient(45deg,#d6d0c4,#d6d0c4_4px,#ece7dc_4px,#ece7dc_8px)]"
                        />
                      ) : u.closed ? (
                        <div className="h-full w-full rounded-md bg-paper-200" />
                      ) : (
                        <button
                          type="button"
                          onClick={() => setManual({ kind: view, unitId: u.id, checkIn: d })}
                          className="h-full w-full rounded-md hover:bg-moss-500/15"
                          aria-label={`จอง ${u.name} ${d}`}
                        />
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
            {!units.length && (
              <tr>
                <td colSpan={days + 1} className="py-12 text-center text-stone-500">
                  {view === "ROOM" ? "ยังไม่มีห้องพัก — เพิ่มได้ที่เมนูห้องพัก" : "ไม่มีแปลงเต็นท์"}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Panel>

      <div className="mt-3 flex flex-wrap gap-4 text-xs text-stone-600">
        {(
          [
            ["bg-moss-600", "ยืนยันแล้ว"],
            ["bg-sky-500/80", "รอตรวจสลิป"],
            ["bg-ember-500/80", "รอชำระ (กันไว้ 30 นาที)"],
            ["bg-stone-400", "เช็คเอาท์แล้ว"],
            ["bg-[repeating-linear-gradient(45deg,#d6d0c4,#d6d0c4_3px,#ece7dc_3px,#ece7dc_6px)]", "ปิดห้อง/ปิดวัน"],
          ] as const
        ).map(([c, label]) => (
          <span key={label} className="inline-flex items-center gap-1.5">
            <span className={cn("size-3 rounded", c)} />
            {label}
          </span>
        ))}
        <span>คลิกช่องว่างเพื่อเพิ่มการจอง · คลิกช่องที่ปิดเพื่อเปิดอีกครั้ง</span>
      </div>

      {data && data.blocks.length > 0 && (
        <Panel className="mt-6">
          <h2 className="font-display text-lg text-forest-900">ช่วงที่ปิดไว้</h2>
          <ul className="mt-3 divide-y divide-forest-900/8 text-sm">
            {data.blocks.map((bl) => (
              <li key={bl.id} className="flex items-center justify-between gap-3 py-2.5">
                <span>
                  <span className="font-medium text-forest-900">{unitName(bl)}</span> ·{" "}
                  {formatDate(bl.startDate)} – {formatDate(addDays(bl.endDate, -1))}
                  {bl.reason ? <span className="text-stone-500"> · {bl.reason}</span> : null}
                </span>
                <Button size="icon-sm" variant="ghost" onClick={() => removeBlock(bl)}>
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <BookingDetailSheet
        booking={selected}
        open={Boolean(selected)}
        onOpenChange={(o) => !o && setSelected(null)}
        onChanged={(b) => {
          setSelected(b);
          void reload();
        }}
      />
      {campId && (
        <ManualBookingDialog
          campId={campId}
          open={Boolean(manual)}
          onOpenChange={(o) => !o && setManual(null)}
          prefill={manual ?? undefined}
          onCreated={() => void reload()}
        />
      )}
      {campId && data && (
        <BlockDialog
          open={blockOpen}
          onOpenChange={setBlockOpen}
          campId={campId}
          data={data}
          defaultStart={from}
          onSaved={() => void reload()}
        />
      )}
    </AdminShell>
  );
}

function BlockDialog({
  open,
  onOpenChange,
  campId,
  data,
  defaultStart,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  campId: string;
  data: CalendarData;
  defaultStart: string;
  onSaved: () => void;
}) {
  const [target, setTarget] = useState("all");
  const [start, setStart] = useState(defaultStart);
  const [last, setLast] = useState(defaultStart);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setStart(defaultStart);
      setLast(defaultStart);
      setReason("");
      setTarget("all");
    }
  }, [open, defaultStart]);

  const save = async () => {
    setSaving(true);
    try {
      const [type, id] = target.split(":");
      await api.admin.createBlock({
        campingSiteId: campId,
        roomId: type === "room" ? id : undefined,
        plotId: type === "plot" ? id : undefined,
        startDate: start,
        endDate: addDays(last, 1),
        reason,
      });
      toast.success("ปิดการจองช่วงนี้แล้ว");
      onSaved();
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "บันทึกไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-3xl sm:max-w-md">
        <DialogHeader>
          <DialogTitle>ปิดห้อง / ปิดวัน</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3 py-2">
          <Field label="ปิดอะไร">
            <select value={target} onChange={(e) => setTarget(e.target.value)} className={selectClass}>
              <option value="all">ทั้งที่พัก (ทุกห้องและทุกแปลง)</option>
              {data.rooms.length > 0 && (
                <optgroup label="ห้องพัก">
                  {data.rooms.map((r) => (
                    <option key={r.id} value={`room:${r.id}`}>
                      {r.name}
                    </option>
                  ))}
                </optgroup>
              )}
              {data.plots.length > 0 && (
                <optgroup label="แปลงเต็นท์">
                  {data.plots.map((p) => (
                    <option key={p.id} value={`plot:${p.id}`}>
                      {p.name}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="คืนแรกที่ปิด">
              <Input
                type="date"
                value={start}
                onChange={(e) => {
                  const v = e.target.value;
                  if (!v) return;
                  setStart(v);
                  if (last < v) setLast(v);
                }}
                className="rounded-xl"
              />
            </Field>
            <Field label="คืนสุดท้ายที่ปิด">
              <Input
                type="date"
                min={start}
                value={last}
                onChange={(e) => e.target.value && setLast(e.target.value)}
                className="rounded-xl"
              />
            </Field>
          </div>
          <Field label="เหตุผล (ไม่บังคับ)">
            <Input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="เช่น ซ่อมแอร์ / เหมาทั้งที่ / วันหยุดร้าน"
              className="rounded-xl"
            />
          </Field>
          <Button variant="ember" onClick={save} disabled={saving}>
            {saving ? "กำลังบันทึก…" : "ปิดการจอง"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
