"use client";

import { useEffect, useRef, useState } from "react";
import type { CampingPlot, MapObject, PlotStatus, WorldConfig } from "@/lib/types";
import {
  CampScene,
  type EditorTool,
  type HoverInfo,
  type TimeOfDay,
  type ViewMode,
} from "@/lib/three/camp-scene";
import { cn } from "@/lib/utils";

export function CampSceneCanvas({
  world,
  plots,
  objects,
  selectedIds = [],
  statuses,
  editor = false,
  tool = "select",
  className,
  onHover,
  onSelect,
  onReady,
  onPlotTransform,
  onGroundClick,
  sceneRef,
}: {
  world: WorldConfig;
  plots: CampingPlot[];
  objects: MapObject[];
  selectedIds?: string[];
  statuses?: Record<string, PlotStatus>;
  editor?: boolean;
  tool?: EditorTool;
  className?: string;
  onHover?: (info: HoverInfo | null) => void;
  onSelect?: (plotId: string | null) => void;
  onReady?: () => void;
  onPlotTransform?: (
    plotId: string,
    patch: { positionX?: number; positionZ?: number; rotationY?: number },
  ) => void;
  onGroundClick?: (x: number, z: number) => void;
  sceneRef?: React.MutableRefObject<CampScene | null>;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const localRef = useRef<CampScene | null>(null);
  const [progress, setProgress] = useState({ pct: 0, label: "กำลังเตรียมแผนที่" });
  const [ready, setReady] = useState(false);

  const callbacks = useRef({
    onHover,
    onSelect,
    onReady,
    onPlotTransform,
    onGroundClick,
  });
  callbacks.current = {
    onHover,
    onSelect,
    onReady,
    onPlotTransform,
    onGroundClick,
  };

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const scene = new CampScene({
      container: el,
      world,
      plots,
      objects,
      editor,
      onHover: (info) => callbacks.current.onHover?.(info),
      onSelect: (id) => callbacks.current.onSelect?.(id),
      onPlotTransform: (id, patch) =>
        callbacks.current.onPlotTransform?.(id, patch),
      onGroundClick: (x, z) => callbacks.current.onGroundClick?.(x, z),
      onProgress: (pct, label) => setProgress({ pct, label }),
      onReady: () => {
        setReady(true);
        callbacks.current.onReady?.();
      },
    });

    localRef.current = scene;
    if (sceneRef) sceneRef.current = scene;

    return () => {
      scene.dispose();
      localRef.current = null;
      if (sceneRef) sceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [world.seed, editor]);

  useEffect(() => {
    localRef.current?.setSelected(selectedIds);
  }, [selectedIds]);

  useEffect(() => {
    if (statuses) localRef.current?.setStatuses(statuses);
  }, [statuses]);

  useEffect(() => {
    localRef.current?.setTool(tool);
  }, [tool]);

  return (
    <div className={cn("relative h-full w-full overflow-hidden bg-forest-900", className)}>
      <div ref={containerRef} className="absolute inset-0" />
      {!ready && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-forest-950/90 px-6 text-center text-paper-50">
          <div className="mb-5 h-1.5 w-48 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-moss-400 transition-all duration-300"
              style={{ width: `${progress.pct}%` }}
            />
          </div>
          <p className="font-display text-lg">{progress.label}</p>
          <p className="mt-1 text-xs uppercase tracking-[0.28em] text-paper-100/45">
            3D Map Loading · {progress.pct}%
          </p>
        </div>
      )}
    </div>
  );
}

export type { ViewMode, TimeOfDay, EditorTool, HoverInfo };
