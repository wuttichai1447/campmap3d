"use client";

import { useCallback, useEffect, useState } from "react";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";
import type { CampingSite } from "@/lib/types";
import { cn } from "@/lib/utils";

const CAMP_KEY = "campmap.admin.camp";

/** Site picked in the back office, remembered across admin pages. */
export function useAdminCamp(opts: { allowAll?: boolean } = {}) {
  const [camps, setCamps] = useState<CampingSite[]>([]);
  const [campId, setCampIdState] = useState("");
  const [ready, setReady] = useState(false);

  const reloadCamps = useCallback(async () => {
    const rows = await api.listCamps();
    setCamps(rows);
    return rows;
  }, []);

  useEffect(() => {
    reloadCamps().then((rows) => {
      const saved = localStorage.getItem(CAMP_KEY) ?? "";
      if (opts.allowAll && saved === "") {
        setCampIdState("");
      } else {
        const pick =
          rows.find((c) => c.id === saved) ??
          rows.find((c) => (c.roomCount ?? 0) > 0) ??
          rows[0];
        setCampIdState(pick?.id ?? "");
      }
      setReady(true);
    });
  }, [reloadCamps, opts.allowAll]);

  const setCampId = (id: string) => {
    localStorage.setItem(CAMP_KEY, id);
    setCampIdState(id);
  };

  return {
    camps,
    campId,
    camp: camps.find((c) => c.id === campId) ?? null,
    setCampId,
    reloadCamps,
    ready,
  };
}

export const selectClass =
  "h-10 w-full rounded-xl border border-forest-900/15 bg-paper-50 px-3 text-sm text-forest-900 focus:outline-none focus:ring-2 focus:ring-moss-500/40";

export function CampSelect({
  camps,
  value,
  onChange,
  allowAll,
  className,
}: {
  camps: CampingSite[];
  value: string;
  onChange: (id: string) => void;
  allowAll?: boolean;
  className?: string;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cn(selectClass, "w-auto min-w-56", className)}
    >
      {allowAll && <option value="">ทุกที่พัก</option>}
      {camps.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
          {(c.roomCount ?? 0) > 0 ? ` · ${c.roomCount} ห้อง` : ""}
        </option>
      ))}
    </select>
  );
}

export function Field({
  label,
  hint,
  className,
  children,
}: {
  label: string;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label className="text-xs text-stone-600">{label}</Label>
      {children}
      {hint && <p className="text-[11px] text-stone-500">{hint}</p>}
    </div>
  );
}

export function PageTitle({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="eyebrow text-moss-600">{eyebrow}</p>
        <h1 className="mt-2 font-display text-3xl font-semibold text-forest-900">
          {title}
        </h1>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function Panel({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-3xl border border-forest-900/8 bg-paper-50 p-5 shadow-soft",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function Stat({
  label,
  value,
  hint,
  icon: Icon,
}: {
  label: string;
  value: string;
  hint?: string;
  icon?: React.ComponentType<{ className?: string }>;
}) {
  return (
    <Panel>
      <div className="flex items-center justify-between">
        <p className="text-xs uppercase tracking-wider text-stone-500">{label}</p>
        {Icon && <Icon className="size-4 text-moss-600" />}
      </div>
      <p className="mt-3 font-display text-2xl text-forest-900">{value}</p>
      {hint && <p className="mt-1 text-xs text-stone-500">{hint}</p>}
    </Panel>
  );
}
