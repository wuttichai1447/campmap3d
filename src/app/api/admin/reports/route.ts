import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-guard";
import { bangkokToday, getMonthlyReport } from "@/lib/db/repository";
import { errorResponse } from "@/lib/http";

export async function GET(req: Request) {
  const { error } = await requireAdmin();
  if (error) return error;
  try {
    const p = new URL(req.url).searchParams;
    const month = p.get("month") || bangkokToday().slice(0, 7);
    const data = await getMonthlyReport(month, p.get("campId") || undefined);
    return NextResponse.json({ data });
  } catch (err) {
    return errorResponse(err, "GET /api/admin/reports");
  }
}
