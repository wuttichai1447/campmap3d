import { NextResponse } from "next/server";
import { getEquipmentAvailability } from "@/lib/db/repository";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const { searchParams } = new URL(req.url);
  const checkIn = searchParams.get("checkIn");
  const checkOut = searchParams.get("checkOut");
  if (!checkIn || !checkOut) {
    return NextResponse.json(
      { error: "checkIn and checkOut required" },
      { status: 400 },
    );
  }
  const data = await getEquipmentAvailability(id, checkIn, checkOut);
  return NextResponse.json({ data });
}
