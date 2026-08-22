import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-guard";
import { upsertPlot } from "@/lib/db/repository";
import type { CampingPlot } from "@/lib/types";

export async function POST(req: Request) {
  const { error } = await requireAdmin();
  if (error) return error;
  const body = (await req.json()) as CampingPlot;
  const plot = await upsertPlot(body);
  return NextResponse.json({ data: plot }, { status: 201 });
}
