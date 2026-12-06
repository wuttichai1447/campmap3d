import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-guard";
import { bangkokToday, getCalendar } from "@/lib/db/repository";
import { errorResponse } from "@/lib/http";

export async function GET(req: Request) {
  const { error } = await requireAdmin();
  if (error) return error;
  try {
    const p = new URL(req.url).searchParams;
    const campId = p.get("campId");
    if (!campId)
      return NextResponse.json({ error: "campId required" }, { status: 400 });
    const days = Math.min(62, Math.max(1, Number(p.get("days")) || 14));
    const data = await getCalendar(campId, p.get("from") || bangkokToday(), days);
    if (!data) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({ data });
  } catch (err) {
    return errorResponse(err, "GET /api/admin/calendar");
  }
}
