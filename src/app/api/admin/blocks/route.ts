import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-guard";
import { createBlock, deleteBlock, listBlocks } from "@/lib/db/repository";
import { errorResponse, readJson } from "@/lib/http";

export async function GET(req: Request) {
  const { error } = await requireAdmin();
  if (error) return error;
  const p = new URL(req.url).searchParams;
  const data = await listBlocks(
    p.get("campId") ?? "",
    p.get("from") || undefined,
    p.get("to") || undefined,
  );
  return NextResponse.json({ data });
}

export async function POST(req: Request) {
  const { error } = await requireAdmin();
  if (error) return error;
  try {
    const body = await readJson<{
      campingSiteId: string;
      roomId?: string;
      plotId?: string;
      startDate: string;
      endDate: string;
      reason?: string;
    }>(req);
    return NextResponse.json({ data: await createBlock(body) }, { status: 201 });
  } catch (err) {
    return errorResponse(err, "POST /api/admin/blocks");
  }
}

export async function DELETE(req: Request) {
  const { error } = await requireAdmin();
  if (error) return error;
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  return NextResponse.json({ data: await deleteBlock(id) });
}
