"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  BedDouble,
  CalendarDays,
  Clock,
  LogIn,
  LogOut,
  Plus,
  ReceiptText,
  Tent,
  Users,
  Wallet,
} from "lucide-react";
import { AdminShell } from "@/components/layout/admin-shell";
import { BookingDetailSheet } from "@/components/admin/booking-detail-sheet";
import { ManualBookingDialog } from "@/components/admin/manual-booking-dialog";
import {
  CampSelect,
  Panel,
  PageTitle,
  Stat,
  useAdminCamp,
} from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { api, type AdminOverview } from "@/lib/api";
import {
  BOOKING_STATUS_CLASS,
  BOOKING_STATUS_LABEL,
  bookingUnits,
  formatDate,
  thb,
} from "@/lib/format";
import type { Booking } from "@/lib/types";

export default function AdminDashboardPage() {
  const { camps, campId, setCampId, ready } = useAdminCamp({ allowAll: true });
  const [data, setData] = useState<AdminOverview | null>(null);
  const [selected, setSelected] = useState<Booking | null>(null);
  const [manualOpen, setManualOpen] = useState(false);

  const reload = useCallback(async () => {
    setData(await api.admin.overview(campId || undefined));
  }, [campId]);

  useEffect(() => {
    if (ready) void reload();
  }, [ready, reload]);

  const onChanged = (b: Booking) => {
    setSelected(b);
    void reload();
  };

  const chart = (data?.days ?? []).map((d) => ({
    ...d,
    label: formatDate(d.date).split(" ").slice(0, 2).join(" "),
  }));

  return (
    <AdminShell>
      <PageTitle eyebrow="Today" title={`ภาพรวมวันนี้${data ? ` · ${formatDate(data.today)}` : ""}`}>
        <CampSelect camps={camps} value={campId} onChange={setCampId} allowAll />
        {campId && (
          <Button variant="ember" onClick={() => setManualOpen(true)}>
            <Plus />
            เพิ่มการจอง
          </Button>
        )}
      </PageTitle>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="เช็คอินวันนี้" value={String(data?.arrivals.length ?? "–")} icon={LogIn} />
        <Stat label="เช็คเอาท์วันนี้" value={String(data?.departures.length ?? "–")} icon={LogOut} />
        <Stat label="กำลังเข้าพัก" value={String(data?.inHouse ?? "–")} icon={Users} />
        <Stat
          label="สลิปรอตรวจ"
          value={String(data?.verifying.length ?? "–")}
          icon={ReceiptText}
          hint={data?.verifying.length ? "ตรวจด้านล่าง" : undefined}
        />
        <Stat
          label="ห้องพักคืนนี้"
          value={data ? `${data.rooms.occupied}/${data.rooms.total}` : "–"}
          icon={BedDouble}
          hint={
            data?.rooms.total
              ? `เข้าพัก ${Math.round((data.rooms.occupied / data.rooms.total) * 100)}%`
              : "ยังไม่มีห้องพัก"
          }
        />
        <Stat
          label="แปลงเต็นท์คืนนี้"
          value={data ? `${data.plots.occupied}/${data.plots.total}` : "–"}
          icon={Tent}
        />
        <Stat label="รับเงินวันนี้" value={data ? thb(data.revenueToday) : "–"} icon={Wallet} />
        <Stat label="รับเงินเดือนนี้" value={data ? thb(data.revenueMonth) : "–"} icon={Wallet} />
      </div>

      {data && data.verifying.length > 0 && (
        <Panel className="mt-6 border-sky-500/30">
          <h2 className="flex items-center gap-2 font-display text-lg text-forest-900">
            <Clock className="size-4 text-sky-600" />
            สลิปรอตรวจสอบ
          </h2>
          <BookingList items={data.verifying} onOpen={setSelected} />
        </Panel>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel>
          <h2 className="font-display text-lg text-forest-900">เช็คอินวันนี้</h2>
          <BookingList
            items={data?.arrivals ?? []}
            onOpen={setSelected}
            empty="ไม่มีแขกเช็คอินวันนี้"
          />
        </Panel>
        <Panel>
          <h2 className="font-display text-lg text-forest-900">เช็คเอาท์วันนี้</h2>
          <BookingList
            items={data?.departures ?? []}
            onOpen={setSelected}
            empty="ไม่มีแขกเช็คเอาท์วันนี้"
          />
        </Panel>
      </div>

      <Panel className="mt-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg text-forest-900">รับเงิน 7 วันล่าสุด</h2>
          <div className="flex gap-2">
            <Button asChild size="sm" variant="outline">
              <Link href="/admin/calendar">
                <CalendarDays />
                ปฏิทินห้องว่าง
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href="/admin/reports">รายงานรายเดือน</Link>
            </Button>
          </div>
        </div>
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={chart}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e3d8bf" />
            <XAxis dataKey="label" tick={{ fontSize: 12 }} />
            <YAxis tick={{ fontSize: 12 }} />
            <Tooltip formatter={(v) => thb(Number(v))} />
            <Bar
              dataKey="revenue"
              name="รับเงิน"
              fill="#7EA34C"
              radius={[8, 8, 0, 0]}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </Panel>

      <BookingDetailSheet
        booking={selected}
        open={Boolean(selected)}
        onOpenChange={(o) => !o && setSelected(null)}
        onChanged={onChanged}
      />
      {campId && (
        <ManualBookingDialog
          campId={campId}
          open={manualOpen}
          onOpenChange={setManualOpen}
          onCreated={() => void reload()}
        />
      )}
    </AdminShell>
  );
}

function BookingList({
  items,
  onOpen,
  empty = "ไม่มีรายการ",
}: {
  items: Booking[];
  onOpen: (b: Booking) => void;
  empty?: string;
}) {
  if (!items.length) return <p className="mt-3 text-sm text-stone-500">{empty}</p>;
  return (
    <ul className="mt-3 divide-y divide-forest-900/8">
      {items.map((b) => (
        <li key={b.id}>
          <button
            type="button"
            onClick={() => onOpen(b)}
            className="flex w-full items-center justify-between gap-3 py-3 text-left hover:bg-paper-200/40"
          >
            <div className="min-w-0">
              <p className="truncate font-medium text-forest-900">
                {b.contact.name}{" "}
                <span className="text-xs font-normal text-stone-500">· {b.contact.phone}</span>
              </p>
              <p className="truncate text-xs text-stone-600">
                {bookingUnits(b)} · {b.nights} คืน · {b.guests} คน · {b.code}
              </p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1">
              <Badge className={`rounded-full hover:bg-inherit ${BOOKING_STATUS_CLASS[b.status]}`}>
                {b.status === "CONFIRMED" && b.checkedInAt && !b.checkedOutAt ? "เข้าพักอยู่" : BOOKING_STATUS_LABEL[b.status]}
              </Badge>
              <span className="text-xs text-stone-500">{thb(b.total)}</span>
            </div>
          </button>
        </li>
      ))}
    </ul>
  );
}
