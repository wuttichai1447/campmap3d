"use client";

import { useEffect, useRef, useState } from "react";
import maplibregl, {
  type GeoJSONSource,
  type Map as MapLibreMap,
  type Marker,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { CampingPlot, CampingSite } from "@/lib/types";
import { STATUS_COLOR } from "@/lib/format";
import { cn } from "@/lib/utils";

const STYLES = {
  map: "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json",
  satellite:
    "https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json",
};

export type GeoMode = "map" | "satellite";

export function GeoMap({
  camp,
  plots,
  selectedIds = [],
  mode = "map",
  className,
  onSelect,
  editable = false,
  onMarkerMove,
}: {
  camp: CampingSite;
  plots: CampingPlot[];
  selectedIds?: string[];
  mode?: GeoMode;
  className?: string;
  onSelect?: (plotId: string) => void;
  editable?: boolean;
  onMarkerMove?: (plotId: string, lat: number, lng: number) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markersRef = useRef<{ id: string; marker: Marker }[]>([]);
  const [ready, setReady] = useState(false);
  const callbacks = useRef({ onSelect, onMarkerMove });
  callbacks.current = { onSelect, onMarkerMove };

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: STYLES[mode],
      center: [camp.longitude, camp.latitude],
      zoom: 15.2,
      pitch: mode === "satellite" ? 45 : 0,
      bearing: -18,
      attributionControl: false,
    });
    map.addControl(
      new maplibregl.NavigationControl({ visualizePitch: true }),
      "top-right",
    );
    map.addControl(
      new maplibregl.AttributionControl({ compact: true }),
      "bottom-right",
    );
    map.on("load", () => {
      setReady(true);
      drawPolygons(map, plots, selectedIds);
    });
    mapRef.current = map;

    return () => {
      markersRef.current.forEach((m) => m.marker.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camp.id]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    map.setStyle(STYLES[mode]);
    map.once("styledata", () => {
      drawPolygons(map, plots, selectedIds);
      map.easeTo({ pitch: mode === "satellite" ? 45 : 0, duration: 600 });
    });
  }, [mode, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;

    markersRef.current.forEach((m) => m.marker.remove());
    markersRef.current = plots.map((p) => {
      const el = document.createElement("button");
      el.type = "button";
      el.className =
        "grid h-8 min-w-8 place-items-center rounded-full border-2 border-white px-2 text-[11px] font-semibold shadow-md transition hover:scale-110";
      el.style.background = STATUS_COLOR[p.status] ?? "#7EA34C";
      el.style.color = "#fcfaf3";
      el.textContent = p.name;
      el.onclick = (e) => {
        e.stopPropagation();
        callbacks.current.onSelect?.(p.id);
      };
      const marker = new maplibregl.Marker({
        element: el,
        draggable: editable,
      })
        .setLngLat([p.longitude, p.latitude])
        .addTo(map);
      if (editable) {
        marker.on("dragend", () => {
          const { lng, lat } = marker.getLngLat();
          callbacks.current.onMarkerMove?.(p.id, lat, lng);
        });
      }
      return { id: p.id, marker };
    });
    drawPolygons(map, plots, selectedIds);
  }, [plots, ready, editable, selectedIds]);

  return (
    <div className={cn("relative h-full w-full overflow-hidden", className)}>
      <div ref={containerRef} className="absolute inset-0" />
      {!ready && (
        <div className="absolute inset-0 grid place-items-center bg-paper-200 text-sm text-stone-600">
          กำลังโหลดแผนที่…
        </div>
      )}
    </div>
  );
}

function drawPolygons(
  map: MapLibreMap,
  plots: CampingPlot[],
  selectedIds: string[],
) {
  const sourceId = "plots";
  const fillId = "plots-fill";
  const lineId = "plots-line";
  const data: GeoJSON.FeatureCollection = {
    type: "FeatureCollection",
    features: plots
      .filter((p) => p.polygon?.length >= 3)
      .map((p) => ({
        type: "Feature" as const,
        properties: {
          id: p.id,
          name: p.name,
          status: p.status,
          selected: selectedIds.includes(p.id),
          color: selectedIds.includes(p.id)
            ? STATUS_COLOR.SELECTED
            : STATUS_COLOR[p.status],
        },
        geometry: {
          type: "Polygon" as const,
          coordinates: [[...p.polygon, p.polygon[0]]],
        },
      })),
  };

  if (map.getSource(sourceId)) {
    (map.getSource(sourceId) as GeoJSONSource).setData(data);
    return;
  }
  if (!map.isStyleLoaded()) return;

  map.addSource(sourceId, { type: "geojson", data });
  map.addLayer({
    id: fillId,
    type: "fill",
    source: sourceId,
    paint: {
      "fill-color": ["get", "color"],
      "fill-opacity": 0.35,
    },
  });
  map.addLayer({
    id: lineId,
    type: "line",
    source: sourceId,
    paint: {
      "line-color": ["get", "color"],
      "line-width": 2,
    },
  });
}
