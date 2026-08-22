"use client";

import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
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
import { PROVINCES } from "@/lib/data/amenities";
import { useAppStore } from "@/lib/store";
import { cn } from "@/lib/utils";

export function SearchBox({
  className,
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const search = useAppStore((s) => s.search);
  const setSearch = useAppStore((s) => s.setSearch);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (search.province && search.province !== "all")
      params.set("province", search.province);
    if (search.checkIn) params.set("checkIn", search.checkIn);
    if (search.checkOut) params.set("checkOut", search.checkOut);
    params.set("guests", String(search.guests));
    params.set("tents", String(search.tents));
    router.push(`/search?${params.toString()}`);
  };

  return (
    <form
      onSubmit={submit}
      className={cn(
        "rounded-[1.75rem] border border-white/50 bg-paper-50/90 p-4 shadow-lift backdrop-blur-xl sm:p-5",
        className,
      )}
    >
      <div
        className={cn(
          "grid gap-3",
          compact
            ? "sm:grid-cols-2 lg:grid-cols-6"
            : "sm:grid-cols-2 lg:grid-cols-[1.2fr_1fr_1fr_.7fr_.7fr_auto]",
        )}
      >
        <Field label="จังหวัด">
          <Select
            value={search.province}
            onValueChange={(v) => setSearch({ province: v })}
          >
            <SelectTrigger className="h-12 rounded-2xl border-forest-900/10 bg-white">
              <SelectValue placeholder="ทุกจังหวัด" />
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
        </Field>

        <Field label="วันที่เข้าพัก">
          <Input
            type="date"
            value={search.checkIn}
            onChange={(e) => setSearch({ checkIn: e.target.value })}
            className="h-12 rounded-2xl border-forest-900/10 bg-white"
          />
        </Field>

        <Field label="วันที่ออก">
          <Input
            type="date"
            value={search.checkOut}
            onChange={(e) => setSearch({ checkOut: e.target.value })}
            className="h-12 rounded-2xl border-forest-900/10 bg-white"
          />
        </Field>

        <Field label="ผู้เข้าพัก">
          <Input
            type="number"
            min={1}
            max={20}
            value={search.guests}
            onChange={(e) =>
              setSearch({ guests: Math.max(1, Number(e.target.value) || 1) })
            }
            className="h-12 rounded-2xl border-forest-900/10 bg-white"
          />
        </Field>

        <Field label="จำนวนเต็นท์">
          <Input
            type="number"
            min={1}
            max={10}
            value={search.tents}
            onChange={(e) =>
              setSearch({ tents: Math.max(1, Number(e.target.value) || 1) })
            }
            className="h-12 rounded-2xl border-forest-900/10 bg-white"
          />
        </Field>

        <div className={cn("flex items-end", compact && "sm:col-span-2 lg:col-span-1")}>
          <Button type="submit" size="lg" variant="ember" className="h-12 w-full rounded-2xl">
            <Search className="size-4" />
            ค้นหา
          </Button>
        </div>
      </div>
    </form>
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
      <Label className="text-[11px] uppercase tracking-[0.18em] text-stone-500">
        {label}
      </Label>
      {children}
    </div>
  );
}
