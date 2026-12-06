import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-guard";
import { deleteRoom, listRooms, upsertRoom } from "@/lib/db/repository";
import { errorResponse, readJson } from "@/lib/http";
import type { Room } from "@/lib/types";

export async function GET(req: Request) {
  const { error } = await requireAdmin();
  if (error) return error;
  const campId = new URL(req.url).searchParams.get("campId") ?? "";
  return NextResponse.json({ data: await listRooms(campId) });
}

export async function POST(req: Request) {
  const { error } = await requireAdmin();
  if (error) return error;
  try {
    const body = await readJson<Room>(req);
    return NextResponse.json({ data: await upsertRoom(body) }, { status: 201 });
  } catch (err) {
    return errorResponse(err, "POST /api/admin/rooms");
  }
}

export async function DELETE(req: Request) {
  const { error } = await requireAdmin();
  if (error) return error;
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  return NextResponse.json({ data: await deleteRoom(id) });
}
