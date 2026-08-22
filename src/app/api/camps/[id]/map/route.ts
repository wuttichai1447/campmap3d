import { NextResponse } from "next/server";
import { getCampMap } from "@/lib/db/repository";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const map = await getCampMap(id);
  if (!map) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ data: map });
}
