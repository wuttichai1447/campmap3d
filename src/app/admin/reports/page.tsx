"use client";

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
import { AdminShell } from "@/components/layout/admin-shell";
import {
  CampSelect,
  PageTitle,
  Panel,
  Stat,
  useAdminCamp,
} from "@/components/admin/ui";
import { Input } from "@/components/ui/input";
import { api, type MonthlyReport } from "@/lib/api";
import {
  BOOKING_KIND_LABEL,
  BOOKING_SOURCE_LABEL,
  PAYMENT_METHOD_LABEL,
  thb,
  todayISO,
} from "@/lib/format";

export default function AdminReportsPage() {
  const { camps, campId, setCampId, ready } = useAdminCamp({ allowAll: true });
  const [month, setMonth] = useState(todayISO().slice(0, 7));
  const [data, setData] = useState<MonthlyReport | null>(null);

  const reload = useCallback(async () => {
    setData(await api.admin.report(month, campId || undefined));
  }, [month, campId]);

  useEffect(() => {
    if (ready) void reload();
  }, [ready, reload]);

  const chart = (data?.daily ?? []).map((d) => ({
    ...d,
    day: Number(d.date.slice(8)),
  }));

  return (
    <AdminShell>
      <PageTitle eyebrow="Reports" title="รายงานรายเดือน">
        <CampSelect camps={camps} value={campId} onChange={setCampId} allowAll />
        <Input
          type="month"
          value={month}
          onChange={(e) => e.target.value && setMonth(e.target.value)}
          className="h-10 w-44 rounded-xl"
        />
      </PageTitle>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="รับเงินในเดือน" value={data ? thb(data.revenue) : "–"} />
        <Stat
          label="การจองใหม่"
          value={data ? String(data.bookings) : "–"}
          hint={data ? `ยกเลิก ${data.cancelled} · ผู้เข้าพัก ${data.guests} คน` : undefined}
        />
        <Stat label="อัตราเข้าพักห้อง" value={data ? `${data.roomOccupancy}%` : "–"} />
        <Stat label="อัตราใช้แปลงเต็นท์" value={data ? `${data.plotOccupancy}%` : "–"} />
      </div>

      <Panel className="mt-6">
        <h2 className="mb-4 font-display text-lg text-forest-900">รับเงินรายวัน</h2>
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={chart}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e3d8bf" />
            <XAxis dataKey="day" tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip formatter={(v) => thb(Number(v))} labelFormatter={(d) => `วันที่ ${d}`} />
            <Bar dataKey="revenue" name="รับเงิน" fill="#7EA34C" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </Panel>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel>
          <h2 className="font-display text-lg text-forest-900">อัตราเข้าพักรายห้อง</h2>
          <ul className="mt-3 space-y-2.5 text-sm">
            {data?.rooms.map((r) => (
              <li key={r.id}>
                <div className="flex justify-between">
                  <span>{r.name}</span>
                  <span className="text-stone-600">
                    {r.nights} คืน · {r.occupancy}%
                  </span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-paper-200">
                  <div
                    className="h-full rounded-full bg-moss-500"
                    style={{ width: `${Math.min(100, r.occupancy)}%` }}
                  />
                </div>
              </li>
            ))}
            {!data?.rooms.length && <li className="text-stone-500">ไม่มีห้องพัก</li>}
          </ul>
        </Panel>

        <div className="space-y-6">
          <Breakdown
            title="ช่องทางที่ลูกค้าจอง"
            rows={(data?.bySource ?? []).map((r) => ({
              label: BOOKING_SOURCE_LABEL[r.key] ?? r.key,
              count: r.count,
              total: r.total,
            }))}
          />
          <Breakdown
            title="ประเภทการจอง"
            rows={(data?.byKind ?? []).map((r) => ({
              label: BOOKING_KIND_LABEL[r.key] ?? r.key,
              count: r.count,
              total: r.total,
            }))}
          />
          <Breakdown
            title="แพ็กเกจที่ขายได้"
            rows={(data?.byRatePlan ?? [])
              .filter((r) => r.key !== "-")
              .map((r) => ({ label: r.key, count: r.count, total: r.total }))}
          />
          <Breakdown
            title="รับเงินตามช่องทาง"
            rows={(data?.byMethod ?? []).map((r) => ({
              label: PAYMENT_METHOD_LABEL[r.key] ?? r.key,
              total: r.total,
            }))}
          />
        </div>
      </div>
    </AdminShell>
  );
}

function Breakdown({
  title,
  rows,
}: {
  title: string;
  rows: { label: string; count?: number; total: number }[];
}) {
  return (
    <Panel>
      <h2 className="font-display text-lg text-forest-900">{title}</h2>
      <ul className="mt-3 divide-y divide-forest-900/8 text-sm">
        {rows.map((r) => (
          <li key={r.label} className="flex justify-between py-2">
            <span>{r.label}</span>
            <span className="text-stone-700">
              {r.count !== undefined ? `${r.count} รายการ · ` : ""}
              {thb(r.total)}
            </span>
          </li>
        ))}
        {!rows.length && <li className="py-2 text-stone-500">ไม่มีข้อมูล</li>}
      </ul>
    </Panel>
  );
}
