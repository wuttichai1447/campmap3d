import { NextResponse } from "next/server";
import { getAvailability } from "@/lib/db/repository";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const campId = searchParams.get("campId");
  if (!campId) {
    return NextResponse.json({ error: "campId required" }, { status: 400 });
  }
  const data = await getAvailability(
    campId,
    searchParams.get("checkIn") ?? undefined,
    searchParams.get("checkOut") ?? undefined,
  );
  return NextResponse.json({ data });
}
