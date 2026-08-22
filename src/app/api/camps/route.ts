import { NextResponse } from "next/server";
import { listCamps } from "@/lib/db/repository";
import type { SearchFilters } from "@/lib/types";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const filters: SearchFilters = {
    q: searchParams.get("q") ?? undefined,
    province: searchParams.get("province") ?? undefined,
    district: searchParams.get("district") ?? undefined,
    minPrice: num(searchParams.get("minPrice")),
    maxPrice: num(searchParams.get("maxPrice")),
    maxDistance: num(searchParams.get("maxDistance")),
    amenities: searchParams.get("amenities")?.split(",").filter(Boolean) as
      | SearchFilters["amenities"]
      | undefined,
    sort: (searchParams.get("sort") as SearchFilters["sort"]) ?? "recommended",
  };
  const camps = await listCamps(filters);
  return NextResponse.json({ data: camps });
}

function num(v: string | null) {
  if (v == null || v === "") return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}
