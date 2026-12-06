"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  Check,
  Moon,
  Mountain,
  Satellite,
  Sun,
  Sunset,
  Layers3,
  Map as MapIcon,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { AmenityChip } from "@/components/camp/amenity-chip";
import { EquipmentPicker } from "@/components/camp/equipment-picker";
import { SiteHeader } from "@/components/layout/site-header";
import { sumEquipment } from "@/lib/data/equipment";
import {
  CampSceneCanvas,
  type HoverInfo,
  type TimeOfDay,
  type ViewMode,
} from "@/components/map/camp-scene-canvas";
import { GeoMap, type GeoMode } from "@/components/map/geo-map";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { CampScene } from "@/lib/three/camp-scene";
import { api } from "@/lib/api";
import {
  STATUS_COLOR,
  STATUS_LABEL,
  VIEW_LABEL,
  TERRAIN_LABEL,
  baht,
  thb,
  nightsBetween,
} from "@/lib/format";
import { useAppStore } from "@/lib/store";
import type {
  CampingPlot,
  CampingSite,
  EquipmentAvailability,
  MapObject,
  PlotStatus,
} from "@/lib/types";
import { cn } from "@/lib/utils";

type MapMode = "3d" | "map" | "satellite";

export default function CampMapPage() {
  const { campId } = useParams<{ campId: string }>();
  const router = useRouter();
  const search = useAppStore((s) => s.search);
  const draft = useAppStore((s) => s.draft);
  const startDraft = useAppStore((s) => s.startDraft);
  const togglePlot = useAppStore((s) => s.togglePlot);
  const patchDraft = useAppStore((s) => s.patchDraft);
  const setEquipmentQty = useAppStore((s) => s.setEquipmentQty);

  const sceneRef = useRef<CampScene | null>(null);
  const [camp, setCamp] = useState<CampingSite | null>(null);
  const [plots, setPlots] = useState<CampingPlot[]>([]);
  const [objects, setObjects] = useState<MapObject[]>([]);
  const [statuses, setStatuses] = useState<Record<string, PlotStatus>>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hover, setHover] = useState<HoverInfo | null>(null);
  const [mapMode, setMapMode] = useState<MapMode>("3d");
  const [time, setTime] = useState<TimeOfDay>("day");
  const [view, setView] = useState<ViewMode>("orbit");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [gearStock, setGearStock] = useState<Record<string, number>>({});

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const data = await api.getCampMap(campId);
        const avail = await api.getAvailability(
          data.camp.id,
          search.checkIn,
          search.checkOut,
        );
        const statusMap = Object.fromEntries(
          avail.map((a) => [a.plotId, a.status]),
        ) as Record<string, PlotStatus>;
        const merged = data.plots.map((p) => ({
          ...p,
          status: statusMap[p.id] ?? p.status,
        }));
        setCamp(data.camp);
        setPlots(merged);
        setObjects(data.objects);
        setStatuses(statusMap);
        const stock = await api.getEquipmentAvailability(
          data.camp.id,
          search.checkIn,
          search.checkOut,
        );
        setGearStock(
          Object.fromEntries(
            stock.map((s: EquipmentAvailability) => [s.id, s.available]),
          ),
        );
        if (!draft || draft.campId !== data.camp.id || draft.kind === "ROOM") {
          startDraft({
            kind: "CAMPING",
            campId: data.camp.id,
            campName: data.camp.name,
            campImage: data.camp.images[0],
            province: data.camp.province,
            checkIn: search.checkIn,
            checkOut: search.checkOut,
            guests: search.guests,
            tents: search.tents,
            plots: [],
            equipment: [],
          });
        } else {
          patchDraft({
            checkIn: search.checkIn,
            checkOut: search.checkOut,
            guests: search.guests,
            tents: search.tents,
          });
        }
      } catch {
        setCamp(null);
      }
      setLoading(false);
    })();
  }, [campId, search.checkIn, search.checkOut, search.guests, search.tents]);

  const selectedPlot = useMemo(
    () => plots.find((p) => p.id === selectedId) ?? null,
    [plots, selectedId],
  );

  const selectedIds = draft?.plots.map((p) => p.id) ?? [];
  const nights = nightsBetween(search.checkIn, search.checkOut);
  const plotSubtotal =
    (draft?.plots.reduce((s, p) => s + p.price, 0) ?? 0) * nights;
  const gearSelected = draft?.equipment ?? [];
  const gearTotal = sumEquipment(gearSelected, nights);
  const subtotal = plotSubtotal + gearTotal;

  const hoverPlot = hover
    ? plots.find((p) => p.id === hover.plotId)
    : null;

  const onSelectPlot = (plotId: string | null) => {
    if (!plotId) {
      setSelectedId(null);
      return;
    }
    const plot = plots.find((p) => p.id === plotId);
    if (!plot) return;
    setSelectedId(plotId);
    setMobileOpen(true);
    sceneRef.current?.focusPlot(plotId);
  };

  const choosePlot = () => {
    if (!selectedPlot || !camp) return;
    if (selectedPlot.status === "BOOKED" || selectedPlot.status === "MAINTENANCE") {
      toast.error("พื้นที่นี้ไม่พร้อมให้จอง");
      return;
    }
    togglePlot({
      id: selectedPlot.id,
      name: selectedPlot.name,
      price: selectedPlot.price,
      view: selectedPlot.viewType,
    });
    toast.success(
      selectedIds.includes(selectedPlot.id)
        ? `นำ ${selectedPlot.name} ออกจากรายการแล้ว`
        : `เลือก ${selectedPlot.name} แล้ว`,
    );
  };

  const goCheckout = () => {
    if (!draft?.plots.length) {
      toast.error("กรุณาเลือกพื้นที่อย่างน้อย 1 แปลง");
      return;
    }
    router.push("/checkout");
  };

  if (loading) {
    return (
      <div className="grid h-svh place-items-center bg-forest-950 text-paper-50">
        <div className="text-center">
          <div className="mx-auto mb-4 h-1.5 w-40 animate-pulse rounded-full bg-moss-400/60" />
          <p className="font-display text-xl">กำลังโหลดแผนที่ 3D…</p>
        </div>
      </div>
    );
  }

  if (!camp) {
    return (
      <div className="grid h-svh place-items-center bg-paper-100">
        <div className="text-center">
          <h1 className="font-display text-3xl">ไม่พบลาน</h1>
          <Button asChild className="mt-4">
            <Link href="/search">กลับไปค้นหา</Link>
          </Button>
        </div>
      </div>
    );
  }

  const PlotDetails = (
    <div>
      {selectedPlot ? (
        <PlotPanel
          plot={selectedPlot}
          nights={nights}
          chosen={selectedIds.includes(selectedPlot.id)}
          onChoose={choosePlot}
          onClose={() => {
            setSelectedId(null);
            setMobileOpen(false);
          }}
        />
      ) : (
        <div className="space-y-4 p-5 text-sm text-stone-600">
          <p className="font-display text-xl text-forest-900">
            เลือกพื้นที่กางเต็นท์
          </p>
          <p>
            คลิกแปลงสีเขียวบนแผนที่เพื่อดูรายละเอียด ราคา และวิว
            จากนั้นกด “เลือกพื้นที่นี้” ได้เช่าอุปกรณ์ด้านล่างถ้าลืมของมา
          </p>
          <Legend />
        </div>
      )}
      <div className="border-t border-forest-900/8 p-5">
        <EquipmentPicker
          selected={gearSelected}
          nights={nights}
          onChange={setEquipmentQty}
          available={gearStock}
        />
      </div>
    </div>
  );

  return (
    <div className="flex h-svh flex-col bg-forest-950">
      <SiteHeader tone="light" />

      <div className="relative flex min-h-0 flex-1">
        {/* Map canvas */}
        <div className="relative min-w-0 flex-1">
          {mapMode === "3d" ? (
            <CampSceneCanvas
              world={camp.world}
              plots={plots}
              objects={objects}
              selectedIds={selectedIds}
              statuses={statuses}
              sceneRef={sceneRef}
              onHover={setHover}
              onSelect={onSelectPlot}
              className="h-full w-full"
            />
          ) : (
            <GeoMap
              camp={camp}
              plots={plots}
              selectedIds={selectedIds}
              mode={mapMode as GeoMode}
              onSelect={onSelectPlot}
              className="h-full w-full"
            />
          )}

          {/* Hover tooltip */}
          {hover && hoverPlot && mapMode === "3d" && (
            <div
              className="pointer-events-none absolute z-20 w-56 rounded-2xl glass-dark px-3.5 py-3 text-paper-50 shadow-lift"
              style={{
                left: Math.min(hover.x + 16, window.innerWidth - 240),
                top: Math.max(hover.y - 20, 12),
              }}
            >
              <p className="font-display text-lg">พื้นที่ {hoverPlot.name}</p>
              <p className="mt-1 text-xs text-paper-100/70">
                รองรับ {hoverPlot.tentCapacity} เต็นท์ · {VIEW_LABEL[hoverPlot.viewType]}
              </p>
              <p className="mt-1 text-sm font-medium text-moss-300">
                {baht(hoverPlot.price)} / คืน
              </p>
            </div>
          )}

          {/* Top controls */}
          <div className="absolute left-3 top-3 z-20 flex flex-wrap gap-2 sm:left-4 sm:top-4">
            <div className="flex rounded-full glass-dark p-1 shadow-soft">
              {(
                [
                  ["3d", "3D", Layers3],
                  ["map", "2D", MapIcon],
                  ["satellite", "Satellite", Satellite],
                ] as const
              ).map(([mode, label, Icon]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setMapMode(mode)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition",
                    mapMode === mode
                      ? "bg-paper-50 text-forest-900"
                      : "text-paper-100/75 hover:text-paper-50",
                  )}
                >
                  <Icon className="size-3.5" />
                  {label}
                </button>
              ))}
            </div>

            {mapMode === "3d" && (
              <>
                <div className="flex rounded-full glass-dark p-1 shadow-soft">
                  {(
                    [
                      ["orbit", "Perspective"],
                      ["top", "Top"],
                      ["cinematic", "Cinematic"],
                    ] as const
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => {
                        setView(mode);
                        sceneRef.current?.setView(mode);
                      }}
                      className={cn(
                        "rounded-full px-3 py-1.5 text-xs font-medium transition",
                        view === mode
                          ? "bg-paper-50 text-forest-900"
                          : "text-paper-100/75 hover:text-paper-50",
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="flex rounded-full glass-dark p-1 shadow-soft">
                  {(
                    [
                      ["day", Sun],
                      ["golden", Sunset],
                      ["night", Moon],
                    ] as const
                  ).map(([t, Icon]) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        setTime(t);
                        sceneRef.current?.setTimeOfDay(t);
                      }}
                      className={cn(
                        "grid size-8 place-items-center rounded-full transition",
                        time === t
                          ? "bg-paper-50 text-forest-900"
                          : "text-paper-100/75 hover:text-paper-50",
                      )}
                      aria-label={t}
                    >
                      <Icon className="size-3.5" />
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Camp title chip */}
          <div className="absolute bottom-24 left-3 z-20 max-w-[min(100%,320px)] rounded-2xl glass-dark px-4 py-3 text-paper-50 shadow-lift sm:bottom-6 sm:left-4">
            <p className="text-[10px] uppercase tracking-[0.28em] text-moss-300">
              {camp.nameEn}
            </p>
            <p className="font-display text-lg leading-tight">{camp.name}</p>
            <p className="mt-0.5 flex items-center gap-1 text-xs text-paper-100/60">
              <Mountain className="size-3" />
              {camp.district}, {camp.province}
            </p>
          </div>

          {/* Mobile booking bar */}
          <div className="absolute inset-x-0 bottom-0 z-20 border-t border-white/10 bg-forest-950/90 p-3 backdrop-blur-xl sm:hidden">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs text-paper-100/60">
                  {selectedIds.length} พื้นที่ · {nights} คืน
                  {gearSelected.some((r) => r.qty > 0)
                    ? ` · อุปกรณ์ ${gearSelected.reduce((n, r) => n + r.qty, 0)} ชิ้น`
                    : ""}
                </p>
                <p className="font-display text-lg text-paper-50">
                  {thb(subtotal || 0)}
                </p>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="dark" onClick={() => setMobileOpen(true)}>
                  {selectedPlot ? "รายละเอียด" : "อุปกรณ์"}
                </Button>
                <Button size="sm" variant="ember" onClick={goCheckout}>
                  จอง
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* Desktop side panel */}
        <aside className="hidden w-[360px] shrink-0 flex-col border-l border-forest-900/10 bg-paper-50 sm:flex">
          <div className="border-b border-forest-900/8 px-5 py-4">
            <p className="eyebrow text-moss-600">Plot selection</p>
            <h1 className="mt-1 font-display text-2xl text-forest-900">
              เลือกพื้นที่
            </h1>
            <p className="mt-1 text-xs text-stone-500">
              {search.checkIn} → {search.checkOut} · {nights} คืน ·{" "}
              {search.guests} คน · {search.tents} เต็นท์
            </p>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">{PlotDetails}</div>
          <div className="border-t border-forest-900/8 p-4">
            {selectedIds.length > 0 && (
              <div className="mb-3 flex flex-wrap gap-1.5">
                {draft?.plots.map((p) => (
                  <Badge
                    key={p.id}
                    className="cursor-pointer rounded-full bg-moss-500/15 text-forest-800 hover:bg-status-booked/20"
                    onClick={() =>
                      togglePlot({
                        id: p.id,
                        name: p.name,
                        price: p.price,
                        view: p.view,
                      })
                    }
                  >
                    {p.name} · {thb(p.price)}
                    <X className="ml-1 size-3" />
                  </Badge>
                ))}
              </div>
            )}
            <div className="mb-3 flex items-end justify-between">
              <div>
                <p className="text-xs text-stone-500">ยอดรวมประมาณ</p>
                <p className="font-display text-2xl text-forest-900">
                  {thb(subtotal)}
                </p>
                {gearTotal > 0 && (
                  <p className="mt-0.5 text-[11px] text-stone-500">
                    พื้นที่ {thb(plotSubtotal)} · อุปกรณ์ {thb(gearTotal)}
                  </p>
                )}
              </div>
              <p className="text-xs text-stone-500">ยังไม่รวมค่าบริการ</p>
            </div>
            <Button
              className="w-full"
              size="lg"
              variant="ember"
              onClick={goCheckout}
              disabled={!selectedIds.length}
            >
              ดำเนินการจอง
            </Button>
          </div>
        </aside>
      </div>

      {/* Mobile bottom sheet */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="bottom" className="max-h-[78vh] overflow-y-auto rounded-t-3xl p-0">
          <SheetHeader className="sr-only">
            <SheetTitle>รายละเอียดพื้นที่และอุปกรณ์</SheetTitle>
          </SheetHeader>
          {PlotDetails}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function PlotPanel({
  plot,
  nights,
  chosen,
  onChoose,
  onClose,
}: {
  plot: CampingPlot;
  nights: number;
  chosen: boolean;
  onChoose: () => void;
  onClose: () => void;
}) {
  const unavailable =
    plot.status === "BOOKED" || plot.status === "MAINTENANCE";

  return (
    <div className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow text-moss-600">Camping plot</p>
          <h2 className="mt-1 font-display text-3xl text-forest-900">
            พื้นที่ {plot.name}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="grid size-9 place-items-center rounded-full border border-forest-900/10 text-stone-500 hover:bg-paper-200"
        >
          <X className="size-4" />
        </button>
      </div>

      <div className="mt-4 flex items-center gap-2">
        <span
          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium text-paper-50"
          style={{ background: STATUS_COLOR[plot.status] }}
        >
          {STATUS_LABEL[plot.status]}
        </span>
        <span className="text-xs text-stone-500">โซน {plot.zone}</span>
      </div>

      <dl className="mt-5 space-y-3 rounded-2xl bg-paper-200/60 p-4 text-sm">
        <Info label="ขนาด" value={`${plot.width} × ${plot.depth} เมตร`} />
        <Info
          label="รองรับ"
          value={`${plot.tentCapacity} เต็นท์ · ${plot.capacity} คน`}
        />
        <Info label="วิว" value={VIEW_LABEL[plot.viewType]} />
        <Info label="พื้น" value={TERRAIN_LABEL[plot.terrainType]} />
      </dl>

      <p className="mt-5 text-xs uppercase tracking-wider text-stone-500">
        สิ่งอำนวยความสะดวก
      </p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {plot.amenities.map((a) => (
          <AmenityChip key={a} amenity={a} />
        ))}
      </div>

      <div className="mt-6 rounded-2xl border border-forest-900/10 p-4">
        <p className="text-xs text-stone-500">ราคา</p>
        <p className="font-display text-3xl text-forest-900">
          {thb(plot.price)}
          <span className="ml-1 text-sm font-sans font-normal text-stone-500">
            / คืน
          </span>
        </p>
        <p className="mt-1 text-sm text-stone-600">
          {nights} คืน = {thb(plot.price * nights)}
        </p>
      </div>

      <Button
        className="mt-5 w-full"
        size="lg"
        variant={chosen ? "outline" : "ember"}
        disabled={unavailable}
        onClick={onChoose}
      >
        {unavailable ? (
          "ไม่พร้อมให้จอง"
        ) : chosen ? (
          <>
            <Check className="size-4" />
            เลือกแล้ว — คลิกเพื่อยกเลิก
          </>
        ) : (
          "เลือกพื้นที่นี้"
        )}
      </Button>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-stone-600">{label}</dt>
      <dd className="font-medium text-forest-900">{value}</dd>
    </div>
  );
}

function Legend() {
  return (
    <div className="grid grid-cols-2 gap-2">
      {(
        [
          ["AVAILABLE", "ว่าง"],
          ["SELECTED", "กำลังเลือก"],
          ["BOOKED", "ถูกจอง"],
          ["MAINTENANCE", "ปิดปรับปรุง"],
        ] as const
      ).map(([k, label]) => (
        <div key={k} className="flex items-center gap-2 text-xs">
          <span
            className="size-3 rounded-full"
            style={{ background: STATUS_COLOR[k] }}
          />
          {label}
        </div>
      ))}
    </div>
  );
}
