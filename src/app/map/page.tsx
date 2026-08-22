"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PageShell } from "@/components/layout/page-shell";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import type { CampingSite } from "@/lib/types";
import { thb } from "@/lib/format";

export default function MapOverviewPage() {
  const [camps, setCamps] = useState<CampingSite[]>([]);

  useEffect(() => {
    api.listCamps({ sort: "rating" }).then(setCamps);
  }, []);

  return (
    <PageShell>
      <div className="container py-10">
        <p className="eyebrow text-moss-600">Camp map</p>
        <h1 className="mt-2 font-display text-4xl font-semibold text-forest-900">
          แผนที่ลานกางเต็นท์
        </h1>
        <p className="mt-2 max-w-2xl text-stone-600">
          เลือกลานแล้วเปิด Interactive 3D Map เพื่อเลือกจุดกางเต็นท์ของคุณ
        </p>

        <div className="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {camps.map((c) => (
            <Link
              key={c.id}
              href={`/camp/${c.slug}/map`}
              className="group rounded-3xl border border-forest-900/8 bg-paper-50 p-5 shadow-soft transition hover:-translate-y-0.5 hover:shadow-lift"
            >
              <p className="eyebrow text-moss-600">{c.nameEn}</p>
              <h2 className="mt-1 font-display text-2xl text-forest-900 group-hover:text-forest-700">
                {c.name}
              </h2>
              <p className="mt-1 text-sm text-stone-600">
                {c.district}, {c.province}
              </p>
              <p className="mt-4 text-sm">
                เริ่มต้น{" "}
                <span className="font-semibold text-forest-900">
                  {thb(c.priceFrom)}
                </span>{" "}
                / คืน
              </p>
              <span className="mt-4 inline-flex text-sm font-medium text-ember-600">
                เปิดแผนที่ 3D →
              </span>
            </Link>
          ))}
        </div>

        <div className="mt-10">
          <Button asChild variant="outline">
            <Link href="/search">ค้นหาด้วยตัวกรอง</Link>
          </Button>
        </div>
      </div>
    </PageShell>
  );
}
