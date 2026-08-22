import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-guard";
import { deleteCamp } from "@/lib/db/repository";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { error } = await requireAdmin();
  if (error) return error;
  const { id } = await params;
  await deleteCamp(id);
  return NextResponse.json({ data: { ok: true } });
}
