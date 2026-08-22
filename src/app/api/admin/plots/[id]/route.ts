import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-guard";
import { deletePlot, upsertPlot } from "@/lib/db/repository";
import type { CampingPlot } from "@/lib/types";

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { error } = await requireAdmin();
  if (error) return error;
  const { id } = await params;
  const body = (await req.json()) as CampingPlot;
  const plot = await upsertPlot({ ...body, id });
  return NextResponse.json({ data: plot });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { error } = await requireAdmin();
  if (error) return error;
  const { id } = await params;
  await deletePlot(id);
  return NextResponse.json({ data: { ok: true } });
}
