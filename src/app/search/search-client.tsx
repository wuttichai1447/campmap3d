"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { SlidersHorizontal } from "lucide-react";
import { CampCard } from "@/components/camp/camp-card";
import { AmenityChip } from "@/components/camp/amenity-chip";
import { PageShell } from "@/components/layout/page-shell";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Slider } from "@/components/ui/slider";
import { Skeleton } from "@/components/ui/skeleton";
import { FILTER_AMENITIES, PROVINCES } from "@/lib/data/amenities";
import { api } from "@/lib/api";
import { useAppStore } from "@/lib/store";
import type { AmenityKey, CampingSite, SearchFilters } from "@/lib/types";
import { thb } from "@/lib/format";

export default function SearchPage() {
  const params = useSearchParams();
  const router = useRouter();
  const setSearch = useAppStore((s) => s.setSearch);

  const [loading, setLoading] = useState(true);
  const [camps, setCamps] = useState<CampingSite[]>([]);
  const [plotCounts, setPlotCounts] = useState<Record<string, number>>({});
  const [filters, setFilters] = useState<SearchFilters>({
    province: params.get("province") ?? "all",
    minPrice: 0,
    maxPrice: 2000,
    maxDistance: 800,
    amenities: [],
    sort: "recommended",
    q: "",
  });

  useEffect(() => {
    const checkIn = params.get("checkIn");
    const checkOut = params.get("checkOut");
    const guests = params.get("guests");
    const tents = params.get("tents");
    const province = params.get("province");
    setSearch({
      ...(checkIn ? { checkIn } : {}),
      ...(checkOut ? { checkOut } : {}),
      ...(guests ? { guests: Number(guests) } : {}),
      ...(tents ? { tents: Number(tents) } : {}),
      ...(province ? { province } : {}),
    });
    if (province) setFilters((f) => ({ ...f, province }));
  }, [params, setSearch]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    (async () => {
      const rows = await api.listCamps(filters);
      if (!alive) return;
      setCamps(rows);
      const counts: Record<string, number> = {};
      await Promise.all(
        rows.map(async (c) => {
          counts[c.id] = (await api.getPlots(c.id)).length;
        }),
      );
      if (!alive) return;
      setPlotCounts(counts);
      setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, [filters]);

  const districts = useMemo(() => {
    const set = new Set(camps.map((c) => c.district));
    return [...set].sort();
  }, [camps]);

  const toggleAmenity = (key: AmenityKey) => {
    setFilters((f) => {
      const cur = f.amenities ?? [];
      return {
        ...f,
        amenities: cur.includes(key)
          ? cur.filter((a) => a !== key)
          : [...cur, key],
      };
    });
  };

  const FilterPanel = (
    <div className="space-y-7">
      <div>
        <Label className="text-xs uppercase tracking-wider text-stone-500">
          ค้นหา
        </Label>
        <Input
          value={filters.q ?? ""}
          onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
          placeholder="ชื่อลาน / จังหวัด"
          className="mt-2 h-11 rounded-xl"
        />
      </div>

      <div>
        <Label className="text-xs uppercase tracking-wider text-stone-500">
          จังหวัด
        </Label>
        <Select
          value={filters.province ?? "all"}
          onValueChange={(v) => setFilters((f) => ({ ...f, province: v }))}
        >
          <SelectTrigger className="mt-2 h-11 rounded-xl">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">ทุกจังหวัด</SelectItem>
            {PROVINCES.map((p) => (
              <SelectItem key={p} value={p}>
                {p}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div>
        <Label className="text-xs uppercase tracking-wider text-stone-500">
          อำเภอ
        </Label>
        <Select
          value={filters.district ?? "all"}
          onValueChange={(v) =>
            setFilters((f) => ({
              ...f,
              district: v === "all" ? undefined : v,
            }))
          }
        >
          <SelectTrigger className="mt-2 h-11 rounded-xl">
            <SelectValue placeholder="ทุกอำเภอ" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">ทุกอำเภอ</SelectItem>
            {districts.map((d) => (
              <SelectItem key={d} value={d}>
                {d}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div>
        <div className="flex items-center justify-between">
          <Label className="text-xs uppercase tracking-wider text-stone-500">
            ราคา / คืน
          </Label>
          <span className="text-xs text-stone-600">
            {thb(filters.minPrice ?? 0)} – {thb(filters.maxPrice ?? 2000)}
          </span>
        </div>
        <Slider
          className="mt-4"
          min={0}
          max={2000}
          step={50}
          value={[filters.minPrice ?? 0, filters.maxPrice ?? 2000]}
          onValueChange={([min, max]) =>
            setFilters((f) => ({ ...f, minPrice: min, maxPrice: max }))
          }
        />
      </div>

      <div>
        <div className="flex items-center justify-between">
          <Label className="text-xs uppercase tracking-wider text-stone-500">
            ระยะทางจากกทม.
          </Label>
          <span className="text-xs text-stone-600">
            ≤ {filters.maxDistance ?? 800} กม.
          </span>
        </div>
        <Slider
          className="mt-4"
          min={50}
          max={900}
          step={10}
          value={[filters.maxDistance ?? 800]}
          onValueChange={([v]) => setFilters((f) => ({ ...f, maxDistance: v }))}
        />
      </div>

      <div>
        <Label className="text-xs uppercase tracking-wider text-stone-500">
          สิ่งอำนวยความสะดวก
        </Label>
        <div className="mt-3 space-y-2.5">
          {FILTER_AMENITIES.map((key) => {
            const checked = filters.amenities?.includes(key) ?? false;
            return (
              <label
                key={key}
                className="flex cursor-pointer items-center gap-3 rounded-xl px-1 py-1 hover:bg-forest-800/[.04]"
              >
                <Checkbox
                  checked={checked}
                  onCheckedChange={() => toggleAmenity(key)}
                />
                <AmenityChip amenity={key} className="bg-transparent px-0" />
              </label>
            );
          })}
        </div>
      </div>

      <Button
        variant="outline"
        className="w-full"
        onClick={() =>
          setFilters({
            province: "all",
            minPrice: 0,
            maxPrice: 2000,
            maxDistance: 800,
            amenities: [],
            sort: "recommended",
            q: "",
          })
        }
      >
        รีเซ็ตตัวกรอง
      </Button>
    </div>
  );

  return (
    <PageShell headerTone="dark">
      <div className="border-b border-forest-900/8 bg-paper-50">
        <div className="container flex flex-col gap-4 py-8 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow text-moss-600">ค้นหาลานกางเต็นท์</p>
            <h1 className="mt-2 font-display text-3xl font-semibold text-forest-900 sm:text-4xl">
              พบ {loading ? "…" : camps.length} ลานที่ตรงกับคุณ
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="outline" className="lg:hidden">
                  <SlidersHorizontal className="size-4" />
                  ตัวกรอง
                </Button>
              </SheetTrigger>
              <SheetContent
                side="left"
                className="w-[88vw] overflow-y-auto sm:max-w-sm"
              >
                <SheetHeader>
                  <SheetTitle>ตัวกรอง</SheetTitle>
                </SheetHeader>
                <div className="mt-6">{FilterPanel}</div>
              </SheetContent>
            </Sheet>
            <Select
              value={filters.sort}
              onValueChange={(v) =>
                setFilters((f) => ({
                  ...f,
                  sort: v as SearchFilters["sort"],
                }))
              }
            >
              <SelectTrigger className="w-[180px] rounded-full">
                <SelectValue placeholder="เรียงตาม" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="recommended">แนะนำ</SelectItem>
                <SelectItem value="rating">เรตติ้งสูงสุด</SelectItem>
                <SelectItem value="price-asc">ราคาต่ำ–สูง</SelectItem>
                <SelectItem value="price-desc">ราคาสูง–ต่ำ</SelectItem>
                <SelectItem value="distance">ใกล้ที่สุด</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <div className="container grid gap-8 py-8 lg:grid-cols-[280px_1fr]">
        <aside className="hidden rounded-3xl border border-forest-900/8 bg-paper-50 p-5 shadow-soft lg:block">
          {FilterPanel}
        </aside>

        <div>
          {loading ? (
            <div className="grid gap-6 md:grid-cols-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-[420px] rounded-3xl" />
              ))}
            </div>
          ) : camps.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-forest-900/20 bg-paper-50 px-8 py-20 text-center">
              <p className="font-display text-2xl text-forest-900">
                ไม่พบลานที่ตรงเงื่อนไข
              </p>
              <p className="mt-2 text-sm text-stone-600">
                ลองปรับตัวกรองหรือค้นหาจังหวัดอื่น
              </p>
              <Button className="mt-6" onClick={() => router.push("/search")}>
                ล้างการค้นหา
              </Button>
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-2">
              {camps.map((camp) => (
                <CampCard
                  key={camp.id}
                  camp={camp}
                  plotCount={plotCounts[camp.id]}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </PageShell>
  );
}
