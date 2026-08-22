"use client";

import { motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Compass,
  MapPinned,
  Mountain,
  Sparkles,
  Tent,
} from "lucide-react";
import { CampCard } from "@/components/camp/camp-card";
import { SearchBox } from "@/components/camp/search-box";
import { PageShell } from "@/components/layout/page-shell";
import { CampSceneCanvas } from "@/components/map/camp-scene-canvas";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import type { CampingSite, MapObject, CampingPlot } from "@/lib/types";

export default function HomePage() {
  const [camps, setCamps] = useState<CampingSite[]>([]);
  const [plotCounts, setPlotCounts] = useState<Record<string, number>>({});
  const [preview, setPreview] = useState<{
    camp: CampingSite;
    plots: CampingPlot[];
    objects: MapObject[];
  } | null>(null);

  useEffect(() => {
    (async () => {
      const rows = await api.listCamps({ sort: "rating" });
      setCamps(rows);
      const counts: Record<string, number> = {};
      await Promise.all(
        rows.map(async (c) => {
          counts[c.id] = (await api.getPlots(c.id)).length;
        }),
      );
      setPlotCounts(counts);
      const map = await api.getCampMap("mountain-camp");
      if (map) setPreview(map);
    })();
  }, []);

  return (
    <PageShell headerTone="light" className="bg-paper-100">
      {/* HERO */}
      <section className="relative isolate min-h-[100svh] overflow-hidden bg-forest-950 text-paper-50">
        <div className="absolute inset-0">
          <Image
            src="https://images.unsplash.com/photo-1478131143081-80f7f84ca84d?auto=format&fit=crop&w=2400&q=80"
            alt="Camping under mountain sky"
            fill
            priority
            className="object-cover opacity-55"
            sizes="100vw"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-forest-950/90 via-forest-950/55 to-forest-900/30" />
          <div className="absolute inset-0 topo opacity-30" />
        </div>

        <div className="container relative grid min-h-[100svh] items-center gap-10 pb-16 pt-10 lg:grid-cols-[1.05fr_.95fr] lg:gap-14 lg:pb-20 lg:pt-8">
          <div>
            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="eyebrow text-moss-400"
            >
              Interactive 3D Camping Map
            </motion.p>
            <motion.h1
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 }}
              className="mt-4 max-w-xl font-display text-[clamp(2.4rem,5.5vw,4.4rem)] font-semibold leading-[1.05] tracking-tight text-balance"
            >
              ค้นหาพื้นที่กางเต็นท์ที่ใช่
              <span className="block text-moss-300">
                แล้วเลือกจุดกางเต็นท์ของคุณบนแผนที่ 3D
              </span>
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.12 }}
              className="mt-5 max-w-lg text-base leading-relaxed text-paper-100/70 sm:text-lg"
            >
              มองเห็นแปลงจริง วิว แม่น้ำ และสิ่งอำนวยความสะดวกก่อนจอง
              ประสบการณ์แบบ Google Maps × Airbnb สำหรับสายแคมป์ปิ้ง
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="mt-8"
            >
              <SearchBox />
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.35 }}
              className="mt-6 flex flex-wrap items-center gap-3 text-xs text-paper-100/55"
            >
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-3 py-1.5">
                <Tent className="size-3.5 text-moss-400" />
                144+ พื้นที่กางเต็นท์
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-3 py-1.5">
                <Mountain className="size-3.5 text-moss-400" />6 ลานทั่วไทย
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-3 py-1.5">
                <Sparkles className="size-3.5 text-ember-400" />
                Real-time availability
              </span>
            </motion.div>
          </div>

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ delay: 0.18, duration: 0.7 }}
            className="relative"
          >
            <div className="relative aspect-[4/5] overflow-hidden rounded-[2rem] border border-white/15 shadow-2xl sm:aspect-[5/6] lg:aspect-[4/5]">
              {preview ? (
                <CampSceneCanvas
                  world={preview.camp.world}
                  plots={preview.plots}
                  objects={preview.objects}
                  className="h-full w-full"
                />
              ) : (
                <div className="grid h-full place-items-center bg-forest-900 text-sm text-paper-100/60">
                  กำลังโหลดพรีวิว 3D…
                </div>
              )}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-forest-950/80 to-transparent p-5">
                <p className="text-[11px] uppercase tracking-[0.28em] text-moss-300">
                  Live Preview
                </p>
                <p className="mt-1 font-display text-xl">Mountain Camp · เชียงใหม่</p>
              </div>
            </div>
            <div className="absolute -left-3 top-8 hidden rounded-2xl glass-dark px-4 py-3 text-sm text-paper-50 shadow-lift sm:block">
              <p className="flex items-center gap-2">
                <MapPinned className="size-4 text-moss-400" />
                คลิกเลือกแปลง A–D
              </p>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Featured */}
      <section className="container py-20">
        <div className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow text-moss-600">Featured camps</p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-forest-900 sm:text-4xl">
              ลานกางเต็นท์แนะนำ
            </h2>
            <p className="mt-2 max-w-xl text-stone-600">
              เลือกจากลานจริงทั่วไทย แล้วเปิดแผนที่ 3D เพื่อจองจุดกางเต็นท์ของคุณ
            </p>
          </div>
          <Button asChild variant="outline">
            <Link href="/search">
              ดูทั้งหมด
              <ArrowRight className="size-4" />
            </Link>
          </Button>
        </div>

        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {camps.slice(0, 6).map((camp) => (
            <CampCard
              key={camp.id}
              camp={camp}
              plotCount={plotCounts[camp.id]}
            />
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="relative overflow-hidden border-y border-forest-900/8 bg-paper-200/60 py-20">
        <div className="pointer-events-none absolute inset-0 hatch opacity-60" />
        <div className="container relative">
          <div className="mx-auto max-w-2xl text-center">
            <p className="eyebrow text-moss-600">How it works</p>
            <h2 className="mt-2 font-display text-3xl font-semibold text-forest-900 sm:text-4xl">
              จากค้นหาถึงกางเต็นท์ ใน 4 ขั้นตอน
            </h2>
          </div>
          <div className="mt-12 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
            {[
              {
                icon: Compass,
                title: "ค้นหาลาน",
                desc: "กรองตามจังหวัด วันที่ และสิ่งอำนวยความสะดวก",
              },
              {
                icon: Mountain,
                title: "เปิดแผนที่ 3D",
                desc: "หมุน มอง และสำรวจพื้นที่จริงแบบ Interactive",
              },
              {
                icon: MapPinned,
                title: "เลือกแปลง",
                desc: "คลิกพื้นที่ว่าง ดูราคา วิว และสิ่งอำนวยความสะดวก",
              },
              {
                icon: Tent,
                title: "จองและเช็คอิน",
                desc: "ชำระเงิน รับ Booking ID พร้อม QR Check-in",
              },
            ].map((step, i) => (
              <div
                key={step.title}
                className="rounded-3xl border border-forest-900/8 bg-paper-50 p-6 shadow-soft"
              >
                <div className="flex size-12 items-center justify-center rounded-2xl bg-forest-800 text-paper-50">
                  <step.icon className="size-5" />
                </div>
                <p className="mt-5 text-[11px] uppercase tracking-[0.28em] text-stone-500">
                  Step 0{i + 1}
                </p>
                <h3 className="mt-1 font-display text-xl font-semibold text-forest-900">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-stone-600">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="container py-20">
        <div className="relative overflow-hidden rounded-[2rem] bg-forest-900 px-8 py-14 text-paper-50 sm:px-14">
          <div className="absolute inset-0 topo opacity-40" />
          <div className="relative max-w-xl">
            <p className="eyebrow text-moss-400">Ready to pitch?</p>
            <h2 className="mt-3 font-display text-3xl font-semibold sm:text-4xl">
              ลองเลือกจุดกางเต็นท์บนแผนที่ 3D ตอนนี้
            </h2>
            <p className="mt-3 text-paper-100/65">
              เริ่มที่ Mountain Camp เชียงใหม่ — แปลง A–D พร้อมสถานะว่าง/จองแบบเรียลไทม์
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" variant="ember">
                <Link href="/camp/mountain-camp/map">เปิดแผนที่ 3D</Link>
              </Button>
              <Button asChild size="lg" variant="dark">
                <Link href="/search">ค้นหาลานทั้งหมด</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </PageShell>
  );
}
