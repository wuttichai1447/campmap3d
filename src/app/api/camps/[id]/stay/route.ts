import { NextResponse } from "next/server";
import { getStayInfo } from "@/lib/db/repository";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const url = new URL(req.url);
  const data = await getStayInfo(
    id,
    url.searchParams.get("checkIn") ?? undefined,
    url.searchParams.get("checkOut") ?? undefined,
  );
  if (!data) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ data });
}
