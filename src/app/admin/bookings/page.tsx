"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Search } from "lucide-react";
import { AdminShell } from "@/components/layout/admin-shell";
import { BookingDetailSheet } from "@/components/admin/booking-detail-sheet";
import { ManualBookingDialog } from "@/components/admin/manual-booking-dialog";
import {
  CampSelect,
  PageTitle,
  Panel,
  selectClass,
  useAdminCamp,
} from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { api } from "@/lib/api";
import {
  BOOKING_KIND_LABEL,
  BOOKING_SOURCE_LABEL,
  BOOKING_STATUS_CLASS,
  BOOKING_STATUS_LABEL,
  bookingUnits,
  formatDateShort,
  thb,
} from "@/lib/format";
import type { Booking, BookingKind, BookingStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const STATUS_TABS: [BookingStatus | "", string][] = [
  ["", "ทั้งหมด"],
  ["VERIFYING", "รอตรวจสลิป"],
  ["PENDING", "รอชำระ"],
  ["CONFIRMED", "ยืนยันแล้ว"],
  ["COMPLETED", "เสร็จสิ้น"],
  ["CANCELLED", "ยกเลิก"],
];

export default function AdminBookingsPage() {
  const { camps, campId, setCampId, ready } = useAdminCamp({ allowAll: true });
  const [status, setStatus] = useState<BookingStatus | "">("");
  const [kind, setKind] = useState<BookingKind | "">("");
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [rows, setRows] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<Booking | null>(null);
  const [manualOpen, setManualOpen] = useState(false);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setRows(
        await api.admin.listBookings({
          campId: campId || undefined,
          status,
          kind,
          q: query,
          from,
          to,
        }),
      );
    } finally {
      setLoading(false);
    }
  }, [campId, status, kind, query, from, to]);

  useEffect(() => {
    if (ready) void reload();
  }, [ready, reload]);

  const onChanged = (b: Booking) => {
    setSelected(b);
    setRows((cur) => cur.map((r) => (r.id === b.id ? b : r)));
  };

  return (
    <AdminShell>
      <PageTitle eyebrow="Bookings" title="รายการจอง">
        <CampSelect camps={camps} value={campId} onChange={setCampId} allowAll />
        <Button
          variant="ember"
          disabled={!campId}
          title={campId ? undefined : "เลือกที่พักก่อน"}
          onClick={() => setManualOpen(true)}
        >
          <Plus />
          เพิ่มการจอง
        </Button>
      </PageTitle>

      <div className="mt-6 flex flex-wrap gap-1.5">
        {STATUS_TABS.map(([key, label]) => (
          <button
            key={key || "all"}
            type="button"
            onClick={() => setStatus(key)}
            className={cn(
              "rounded-full px-3.5 py-1.5 text-sm transition",
              status === key
                ? "bg-forest-800 text-paper-50"
                : "bg-paper-50 text-stone-600 hover:bg-paper-200",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <Panel className="mt-4">
        <form
          className="grid gap-3 md:grid-cols-[1fr_auto_auto_auto_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            setQuery(q.trim());
          }}
        >
          <div className="relative">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone-400" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="ค้นหา รหัสจอง / ชื่อ / เบอร์โทร / อีเมล"
              className="h-10 rounded-xl pl-9"
            />
          </div>
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value as BookingKind | "")}
            className={cn(selectClass, "md:w-40")}
          >
            <option value="">ทุกประเภท</option>
            <option value="ROOM">ห้องพัก</option>
            <option value="CAMPING">ลานกางเต็นท์</option>
          </select>
          <Input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="h-10 rounded-xl"
            title="เข้าพักตั้งแต่"
          />
          <Input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="h-10 rounded-xl"
            title="ถึง"
          />
          <Button type="submit" variant="outline" className="h-10">
            ค้นหา
          </Button>
        </form>
      </Panel>

      <Panel className="mt-4 overflow-x-auto p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>รหัส</TableHead>
              <TableHead>ลูกค้า</TableHead>
              <TableHead>ห้อง/พื้นที่</TableHead>
              <TableHead>เข้าพัก</TableHead>
              <TableHead>ช่องทาง</TableHead>
              <TableHead className="text-right">ยอด</TableHead>
              <TableHead>สถานะ</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((b) => (
              <TableRow
                key={b.id}
                className="cursor-pointer"
                onClick={() => setSelected(b)}
              >
                <TableCell className="font-mono text-xs">{b.code}</TableCell>
                <TableCell>
                  <p className="font-medium text-forest-900">{b.contact.name}</p>
                  <p className="text-xs text-stone-500">{b.contact.phone}</p>
                </TableCell>
                <TableCell>
                  <p className="max-w-56 truncate">{bookingUnits(b)}</p>
                  <p className="text-xs text-stone-500">
                    {BOOKING_KIND_LABEL[b.kind]}
                    {campId ? "" : ` · ${b.campName}`}
                  </p>
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {formatDateShort(b.checkIn)} – {formatDateShort(b.checkOut)}
                  <p className="text-xs text-stone-500">
                    {b.nights} คืน · {b.guests} คน
                  </p>
                </TableCell>
                <TableCell className="text-xs">{BOOKING_SOURCE_LABEL[b.source]}</TableCell>
                <TableCell className="text-right font-medium">{thb(b.total)}</TableCell>
                <TableCell>
                  <Badge className={`rounded-full hover:bg-inherit ${BOOKING_STATUS_CLASS[b.status]}`}>
                    {b.status === "CONFIRMED" && b.checkedInAt && !b.checkedOutAt ? "เข้าพักอยู่" : BOOKING_STATUS_LABEL[b.status]}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
            {!rows.length && (
              <TableRow>
                <TableCell colSpan={7} className="py-12 text-center text-stone-500">
                  {loading ? "กำลังโหลด…" : "ไม่พบรายการจอง"}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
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
