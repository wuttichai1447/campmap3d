import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-guard";
import { upsertMapObject } from "@/lib/db/repository";
import type { MapObject } from "@/lib/types";

export async function POST(req: Request) {
  const { error } = await requireAdmin();
  if (error) return error;
  const body = (await req.json()) as MapObject;
  const data = await upsertMapObject(body);
  return NextResponse.json({ data }, { status: 201 });
}
