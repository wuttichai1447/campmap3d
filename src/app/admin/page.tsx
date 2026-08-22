"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3, MapPinned, Tent, Trees } from "lucide-react";
import { AdminShell } from "@/components/layout/admin-shell";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { thb } from "@/lib/format";
import type { Booking, CampingSite } from "@/lib/types";

export default function AdminDashboardPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [camps, setCamps] = useState<CampingSite[]>([]);
  const [plotStats, setPlotStats] = useState({
    total: 0,
    available: 0,
    booked: 0,
  });

  useEffect(() => {
    (async () => {
      const rows = await api.listCamps();
      setCamps(rows);
      let total = 0;
      let available = 0;
      let booked = 0;
      for (const c of rows) {
        const plots = await api.getPlots(c.id);
        total += plots.length;
        available += plots.filter((p) => p.status === "AVAILABLE").length;
        booked += plots.filter((p) => p.status === "BOOKED").length;
      }
      setPlotStats({ total, available, booked });
      try {
        setBookings(await api.listBookings());
      } catch {
        setBookings([]);
      }
    })();
  }, []);

  const today = new Date().toISOString().slice(0, 10);
  const todayBookings = bookings.filter(
    (b) => b.createdAt.slice(0, 10) === today,
  );
  const todayRevenue = todayBookings
    .filter((b) => b.status !== "CANCELLED")
    .reduce((s, b) => s + b.total, 0);

  const revenueData = useMemo(() => {
    return Array.from({ length: 7 }).map((_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      const key = d.toISOString().slice(0, 10);
      return {
        day: `${d.getDate()}/${d.getMonth() + 1}`,
        revenue: bookings
          .filter(
            (b) =>
              b.createdAt.slice(0, 10) === key && b.status !== "CANCELLED",
          )
          .reduce((s, b) => s + b.total, 0),
        bookings: bookings.filter((b) => b.createdAt.slice(0, 10) === key)
          .length,
      };
    });
  }, [bookings]);

  const occupancy = plotStats.total
    ? Math.round((plotStats.booked / plotStats.total) * 100)
    : 0;

  return (
    <AdminShell>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {[
          { label: "การจองวันนี้", value: String(todayBookings.length), icon: BarChart3 },
          { label: "รายได้วันนี้", value: thb(todayRevenue), icon: Tent },
          { label: "พื้นที่ทั้งหมด", value: String(plotStats.total), icon: MapPinned },
          { label: "พื้นที่ว่าง", value: String(plotStats.available), icon: Trees },
          { label: "พื้นที่ถูกจอง", value: String(plotStats.booked), icon: Tent },
        ].map((s) => (
          <div
            key={s.label}
            className="rounded-3xl border border-forest-900/8 bg-paper-50 p-5 shadow-soft"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs uppercase tracking-wider text-stone-500">
                {s.label}
              </p>
              <s.icon className="size-4 text-moss-600" />
            </div>
            <p className="mt-3 font-display text-2xl text-forest-900">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <div className="rounded-3xl border border-forest-900/8 bg-paper-50 p-5 shadow-soft">
          <h2 className="mb-4 font-display text-lg text-forest-900">
            Revenue (7 วัน)
          </h2>
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={revenueData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e3d8bf" />
              <XAxis dataKey="day" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip />
              <Line type="monotone" dataKey="revenue" stroke="#356045" strokeWidth={2.5} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div className="rounded-3xl border border-forest-900/8 bg-paper-50 p-5 shadow-soft">
          <h2 className="mb-4 font-display text-lg text-forest-900">
            Bookings (7 วัน)
          </h2>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={revenueData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e3d8bf" />
              <XAxis dataKey="day" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="bookings" fill="#7EA34C" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="mt-6 rounded-3xl border border-forest-900/8 bg-paper-50 p-6 shadow-soft">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow text-moss-600">Occupancy</p>
            <p className="mt-1 font-display text-3xl text-forest-900">{occupancy}%</p>
            <p className="text-sm text-stone-600">
              {plotStats.booked} / {plotStats.total} แปลง · {camps.length} ลาน
            </p>
          </div>
          <div className="flex gap-2">
            <Button asChild variant="outline">
              <Link href="/admin/camps">จัดการลาน</Link>
            </Button>
            <Button asChild variant="ember">
              <Link href="/admin/editor/mountain-camp">เปิด 3D Editor</Link>
            </Button>
          </div>
        </div>
        <div className="mt-4 h-3 overflow-hidden rounded-full bg-paper-200">
          <div className="h-full rounded-full bg-moss-500" style={{ width: `${occupancy}%` }} />
        </div>
      </div>
    </AdminShell>
  );
}
