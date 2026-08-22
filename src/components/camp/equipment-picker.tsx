"use client";

import {
  Armchair,
  BatteryCharging,
  BedDouble,
  Bug,
  CircleDot,
  CookingPot,
  Droplets,
  Fish,
  FishSymbol,
  Flame,
  Flashlight,
  Lamp,
  Layers,
  Minus,
  Package,
  Plus,
  RectangleHorizontal,
  Snowflake,
  Table2,
  Tent,
  TentTree,
  TreePine,
  Worm,
  type LucideIcon,
} from "lucide-react";
import {
  EQUIPMENT,
  EQUIPMENT_CATEGORIES,
  EQUIPMENT_MAP,
  lineTotal,
} from "@/lib/data/equipment";
import { thb } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { EquipmentItem } from "@/lib/types";

const ICONS: Record<string, LucideIcon> = {
  Tent,
  TentTree,
  Layers,
  BedDouble,
  RectangleHorizontal,
  Lamp,
  Flashlight,
  Flame,
  CookingPot,
  Snowflake,
  Droplets,
  Armchair,
  Table2,
  TreePine,
  BatteryCharging,
  Bug,
  Fish,
  FishSymbol,
  CircleDot,
  Package,
  Worm,
};

export function EquipmentPicker({
  selected,
  nights,
  onChange,
  compact = false,
  available,
}: {
  selected: { id: string; qty: number }[];
  nights: number;
  onChange: (id: string, qty: number) => void;
  compact?: boolean;
  available?: Record<string, number>;
}) {
  const qtyOf = (id: string) =>
    selected.find((row) => row.id === id)?.qty ?? 0;

  return (
    <div className={cn(!compact && "space-y-5")}>
      {!compact && (
        <div>
          <p className="eyebrow text-moss-600">Gear rental</p>
          <h3 className="mt-1 font-display text-xl text-forest-900">
            เช่าอุปกรณ์แคมป์
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-stone-500">
            ลืมของมา? เลือกอุปกรณ์จำเป็นสำหรับตั้งแคมป์ได้ที่นี่
            คิดตามจำนวนคืน ยกเว้นรายการที่คิดครั้งเดียวต่อทริป
          </p>
        </div>
      )}

      <div className="space-y-4">
        {EQUIPMENT_CATEGORIES.map((cat) => (
          <div key={cat.key}>
            <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.18em] text-stone-500">
              {cat.label}
            </p>
            <ul className="space-y-2">
              {EQUIPMENT.filter((item) => item.category === cat.key).map(
                (item) => (
                  <EquipmentRow
                    key={item.id}
                    item={item}
                    qty={qtyOf(item.id)}
                    nights={nights}
                    onChange={onChange}
                    maxQty={available?.[item.id]}
                  />
                ),
              )}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

function EquipmentRow({
  item,
  qty,
  nights,
  onChange,
  maxQty,
}: {
  item: EquipmentItem;
  qty: number;
  nights: number;
  onChange: (id: string, qty: number) => void;
  maxQty?: number;
}) {
  const cap = Math.min(8, maxQty ?? 8);
  const soldOut = maxQty === 0;
  const Icon = ICONS[item.icon] ?? Tent;
  const total = lineTotal(item, qty, nights);
  const unitLabel =
    item.billing === "per-night" ? `${thb(item.price)} / คืน` : `${thb(item.price)} / ทริป`;

  return (
    <li
      className={cn(
        "rounded-2xl border px-3 py-2.5 transition",
        qty > 0
          ? "border-moss-500/35 bg-moss-500/8"
          : "border-forest-900/8 bg-paper-50",
      )}
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-forest-800/6 text-forest-800">
          <Icon className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-medium text-forest-900">
                {item.name}
                {item.essential && (
                  <span className="ml-1.5 rounded-full bg-ember-500/12 px-1.5 py-0.5 text-[10px] font-medium text-ember-600">
                    จำเป็น
                  </span>
                )}
              </p>
              <p className="mt-0.5 text-[11px] leading-snug text-stone-500">
                {item.description}
                {typeof maxQty === "number" && (
                  <span className="ml-1 text-forest-800">
                    · เหลือ {maxQty} ชิ้น
                  </span>
                )}
              </p>
            </div>
            <p className="shrink-0 text-xs font-medium text-forest-800">
              {unitLabel}
            </p>
          </div>
          <div className="mt-2 flex items-center justify-between">
            <div className="inline-flex items-center rounded-full border border-forest-900/10 bg-paper-50">
              <button
                type="button"
                className="grid size-7 place-items-center text-stone-500 hover:text-forest-900 disabled:opacity-30"
                disabled={qty <= 0}
                onClick={() => onChange(item.id, qty - 1)}
                aria-label={`ลด ${item.name}`}
              >
                <Minus className="size-3.5" />
              </button>
              <span className="w-6 text-center text-sm font-medium tabular-nums text-forest-900">
                {qty}
              </span>
              <button
                type="button"
                className="grid size-7 place-items-center text-stone-500 hover:text-forest-900 disabled:opacity-30"
                disabled={qty >= cap || soldOut}
                onClick={() => onChange(item.id, qty + 1)}
                aria-label={`เพิ่ม ${item.name}`}
              >
                <Plus className="size-3.5" />
              </button>
            </div>
            {qty > 0 && (
              <p className="text-sm font-medium text-forest-900">{thb(total)}</p>
            )}
          </div>
        </div>
      </div>
    </li>
  );
}

export function equipmentSummaryLabel(
  selected: { id: string; qty: number }[],
) {
  const parts = selected
    .filter((row) => row.qty > 0)
    .map((row) => {
      const item = EQUIPMENT_MAP[row.id];
      return item ? `${item.name} ×${row.qty}` : null;
    })
    .filter(Boolean);
  return parts.join(", ");
}
