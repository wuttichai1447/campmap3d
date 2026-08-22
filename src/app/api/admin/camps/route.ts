import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-guard";
import { upsertCamp } from "@/lib/db/repository";
import type { CampingSite } from "@/lib/types";

export async function POST(req: Request) {
  const { error } = await requireAdmin();
  if (error) return error;
  const body = (await req.json()) as CampingSite;
  const camp = await upsertCamp(body);
  return NextResponse.json({ data: camp }, { status: 201 });
}
