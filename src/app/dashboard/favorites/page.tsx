"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CampCard } from "@/components/camp/camp-card";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { useAppStore } from "@/lib/store";
import type { CampingSite } from "@/lib/types";

export default function FavoritesPage() {
  const favorites = useAppStore((s) => s.favorites);
  const [camps, setCamps] = useState<CampingSite[]>([]);

  useEffect(() => {
    (async () => {
      const rows = (
        await Promise.all(favorites.map((id) => api.getCamp(id).catch(() => null)))
      ).filter(Boolean) as CampingSite[];
      setCamps(rows);
    })();
  }, [favorites]);

  return (
    <DashboardShell>
      <p className="eyebrow text-moss-600">Favorites</p>
      <h1 className="mt-2 font-display text-3xl font-semibold text-forest-900">
        ลานโปรด
      </h1>
      {camps.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-dashed border-forest-900/20 bg-paper-50 px-6 py-16 text-center">
          <p className="text-stone-600">ยังไม่มีลานในรายการโปรด</p>
          <Button asChild className="mt-4" variant="ember">
            <Link href="/search">ไปค้นหาลาน</Link>
          </Button>
        </div>
      ) : (
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {camps.map((c) => (
            <CampCard key={c.id} camp={c} />
          ))}
        </div>
      )}
    </DashboardShell>
  );
}
