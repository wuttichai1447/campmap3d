import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-guard";
import {
  deleteRatePlan,
  listRatePlans,
  upsertRatePlan,
} from "@/lib/db/repository";
import { errorResponse, readJson } from "@/lib/http";
import type { RatePlan } from "@/lib/types";

export async function GET(req: Request) {
  const { error } = await requireAdmin();
  if (error) return error;
  const campId = new URL(req.url).searchParams.get("campId") ?? "";
  return NextResponse.json({ data: await listRatePlans(campId) });
}

export async function POST(req: Request) {
  const { error } = await requireAdmin();
  if (error) return error;
  try {
    const body = await readJson<RatePlan>(req);
    return NextResponse.json({ data: await upsertRatePlan(body) }, { status: 201 });
  } catch (err) {
    return errorResponse(err, "POST /api/admin/rate-plans");
  }
}

export async function DELETE(req: Request) {
  const { error } = await requireAdmin();
  if (error) return error;
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  return NextResponse.json({ data: await deleteRatePlan(id) });
}
