"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import {
  CampSceneCanvas,
  type EditorTool,
} from "@/components/map/camp-scene-canvas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { CampScene } from "@/lib/three/camp-scene";
import { api } from "@/lib/api";
import { thb } from "@/lib/format";
import { useSession } from "@/components/providers/session-provider";
import type {
  CampingPlot,
  CampingSite,
  MapObject,
  PlotStatus,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";

const TOOLS: { id: EditorTool; label: string }[] = [
  { id: "select", label: "Select" },
  { id: "move", label: "Move" },
  { id: "rotate", label: "Rotate" },
  { id: "scale", label: "Scale" },
  { id: "add-plot", label: "Add Plot" },
  { id: "add-tree", label: "Add Tree" },
  { id: "add-road", label: "Add Road" },
  { id: "add-building", label: "Add Building" },
  { id: "delete", label: "Delete" },
];

export default function AdminEditorPage() {
  const { campId } = useParams<{ campId: string }>();
  const router = useRouter();
  const { isAdmin, hydrated } = useSession();
  const sceneRef = useRef<CampScene | null>(null);

  const [camp, setCamp] = useState<CampingSite | null>(null);
  const [plots, setPlots] = useState<CampingPlot[]>([]);
  const [objects, setObjects] = useState<MapObject[]>([]);
  const [tool, setTool] = useState<EditorTool>("select");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (hydrated && !isAdmin) router.replace("/login?next=/admin");
  }, [hydrated, isAdmin, router]);

  useEffect(() => {
    (async () => {
      const data = await api.getCampMap(campId);
      if (!data) {
        setLoading(false);
        return;
      }
      setCamp(data.camp);
      setPlots(data.plots);
      setObjects(data.objects);
      setLoading(false);
    })();
  }, [campId]);

  const selected = plots.find((p) => p.id === selectedId) ?? null;

  const onSelect = (id: string | null) => {
    if (tool === "delete" && id) {
      void (async () => {
        await api.deletePlot(id);
        setPlots((prev) => prev.filter((p) => p.id !== id));
        setSelectedId(null);
        toast.success("ลบแปลงแล้ว");
        sceneRef.current?.syncPlots(
          plots.filter((p) => p.id !== id),
        );
      })();
      return;
    }
    setSelectedId(id);
    if (id) sceneRef.current?.focusPlot(id);
  };

  const onGroundClick = async (x: number, z: number) => {
    if (!camp) return;
    if (tool === "add-plot") {
      const zone = "E";
      const idx = plots.filter((p) => p.zone === zone).length + 1;
      const name = `${zone}${String(idx).padStart(2, "0")}`;
      const plot: CampingPlot = {
        id: `${camp.id}-${name}-${Date.now().toString(36)}`,
        campingSiteId: camp.id,
        name,
        zone,
        latitude: camp.latitude,
        longitude: camp.longitude,
        positionX: x,
        positionY: 0,
        positionZ: z,
        rotationY: 0,
        width: 10,
        depth: 10,
        price: camp.priceFrom,
        capacity: 4,
        tentCapacity: 2,
        status: "AVAILABLE",
        terrainType: "GRASS",
        viewType: "FOREST",
        amenities: ["firepit", "toilet"],
        polygon: [],
      };
      await api.upsertPlot(plot);
      const next = [...plots, plot];
      setPlots(next);
      setSelectedId(plot.id);
      sceneRef.current?.syncPlots(next);
      toast.success(`เพิ่มแปลง ${name}`);
      return;
    }
    if (tool === "add-tree" || tool === "add-building" || tool === "add-road") {
      const type =
        tool === "add-tree"
          ? "PINE"
          : tool === "add-road"
            ? "ROAD"
            : "OFFICE";
      const obj: MapObject = {
        id: `${camp.id}-${type}-${Date.now().toString(36)}`,
        campingSiteId: camp.id,
        type,
        positionX: x,
        positionZ: z,
        rotationY: 0,
        scale: 1,
        label: type,
      };
      await api.upsertMapObject(obj);
      const next = [...objects, obj];
      setObjects(next);
      sceneRef.current?.syncObjects(next);
      toast.success(`เพิ่ม ${type}`);
    }
  };

  const onPlotTransform = async (
    plotId: string,
    patch: { positionX?: number; positionZ?: number; rotationY?: number },
  ) => {
    const plot = plots.find((p) => p.id === plotId);
    if (!plot) return;
    const next = { ...plot, ...patch };
    await api.upsertPlot(next);
    setPlots((prev) => prev.map((p) => (p.id === plotId ? next : p)));
  };

  const savePlotFields = async (patch: Partial<CampingPlot>) => {
    if (!selected) return;
    const next = { ...selected, ...patch };
    await api.upsertPlot(next);
    const list = plots.map((p) => (p.id === next.id ? next : p));
    setPlots(list);
    sceneRef.current?.syncPlots(list);
    toast.success("บันทึกแปลงแล้ว");
  };

  if (loading || !camp) {
    return (
      <div className="grid h-svh place-items-center bg-forest-950 text-paper-50">
        กำลังโหลด Editor…
      </div>
    );
  }

  return (
    <div className="flex h-svh flex-col bg-forest-950">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 text-paper-50">
        <div>
          <p className="text-[10px] uppercase tracking-[0.28em] text-moss-400">
            3D Map Editor
          </p>
          <h1 className="font-display text-lg">{camp.name}</h1>
        </div>
        <div className="flex gap-2">
          <Button asChild size="sm" variant="dark">
            <Link href="/admin/camps">กลับ</Link>
          </Button>
          <Button asChild size="sm" variant="ember">
            <Link href={`/camp/${camp.slug}/map`}>ดูแบบผู้ใช้</Link>
          </Button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1">
        <div className="relative min-w-0 flex-1">
          <CampSceneCanvas
            world={camp.world}
            plots={plots}
            objects={objects}
            selectedIds={selectedId ? [selectedId] : []}
            editor
            tool={tool}
            sceneRef={sceneRef}
            onSelect={onSelect}
            onGroundClick={onGroundClick}
            onPlotTransform={onPlotTransform}
            className="h-full w-full"
          />

          <div className="absolute left-3 top-3 z-20 flex max-w-[calc(100%-1.5rem)] flex-wrap gap-1 rounded-2xl glass-dark p-1.5 shadow-lift">
            {TOOLS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTool(t.id)}
                className={cn(
                  "rounded-xl px-2.5 py-1.5 text-[11px] font-medium transition",
                  tool === t.id
                    ? "bg-paper-50 text-forest-900"
                    : "text-paper-100/75 hover:text-paper-50",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <aside className="hidden w-[320px] shrink-0 overflow-y-auto border-l border-white/10 bg-paper-50 sm:block">
          <div className="p-4">
            <p className="eyebrow text-moss-600">Inspector</p>
            <h2 className="mt-1 font-display text-xl text-forest-900">
              {selected ? `แปลง ${selected.name}` : "เลือกวัตถุ"}
            </h2>

            {!selected ? (
              <p className="mt-4 text-sm text-stone-600">
                ใช้เครื่องมือ Add Plot / Tree / Building แล้วคลิกพื้น
                หรือเลือกแปลงเพื่อแก้ไขราคาและสถานะ
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                <Field label="ชื่อ">
                  <Input
                    defaultValue={selected.name}
                    className="rounded-xl"
                    onBlur={(e) => savePlotFields({ name: e.target.value })}
                  />
                </Field>
                <Field label="ราคา / คืน">
                  <Input
                    type="number"
                    defaultValue={selected.price}
                    className="rounded-xl"
                    onBlur={(e) =>
                      savePlotFields({
                        price: Number(e.target.value) || selected.price,
                      })
                    }
                  />
                </Field>
                <Field label="สถานะ">
                  <Select
                    value={selected.status}
                    onValueChange={(v) =>
                      savePlotFields({ status: v as PlotStatus })
                    }
                  >
                    <SelectTrigger className="rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="AVAILABLE">Available</SelectItem>
                      <SelectItem value="BOOKED">Booked</SelectItem>
                      <SelectItem value="MAINTENANCE">Maintenance</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="ความกว้าง">
                  <Input
                    type="number"
                    defaultValue={selected.width}
                    className="rounded-xl"
                    onBlur={(e) =>
                      savePlotFields({
                        width: Number(e.target.value) || selected.width,
                      })
                    }
                  />
                </Field>
                <Field label="ความลึก">
                  <Input
                    type="number"
                    defaultValue={selected.depth}
                    className="rounded-xl"
                    onBlur={(e) =>
                      savePlotFields({
                        depth: Number(e.target.value) || selected.depth,
                      })
                    }
                  />
                </Field>
                <div className="rounded-xl bg-paper-200/70 p-3 text-xs text-stone-600">
                  ตำแหน่ง ({selected.positionX.toFixed(1)},{" "}
                  {selected.positionZ.toFixed(1)}) · {thb(selected.price)}
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      sceneRef.current?.rotatePlot(selected.id, Math.PI / 8)
                    }
                  >
                    หมุน
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={async () => {
                      await api.deletePlot(selected.id);
                      const next = plots.filter((p) => p.id !== selected.id);
                      setPlots(next);
                      setSelectedId(null);
                      sceneRef.current?.syncPlots(next);
                      toast.success("ลบแล้ว");
                    }}
                  >
                    ลบแปลง
                  </Button>
                </div>
              </div>
            )}

            <div className="mt-8">
              <p className="text-xs uppercase tracking-wider text-stone-500">
                Plots ({plots.length})
              </p>
              <div className="mt-2 max-h-64 space-y-1 overflow-y-auto">
                {plots.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onSelect(p.id)}
                    className={cn(
                      "flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm",
                      selectedId === p.id
                        ? "bg-forest-800 text-paper-50"
                        : "hover:bg-forest-800/[.06]",
                    )}
                  >
                    <span>{p.name}</span>
                    <span className="text-xs opacity-70">{p.status}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs uppercase tracking-wider text-stone-500">
        {label}
      </Label>
      {children}
    </div>
  );
}
