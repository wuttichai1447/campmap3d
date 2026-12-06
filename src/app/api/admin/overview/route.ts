import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-guard";
import { getAdminOverview } from "@/lib/db/repository";
import { errorResponse } from "@/lib/http";

export async function GET(req: Request) {
  const { error } = await requireAdmin();
  if (error) return error;
  try {
    const campId = new URL(req.url).searchParams.get("campId") || undefined;
    return NextResponse.json({ data: await getAdminOverview(campId) });
  } catch (err) {
    return errorResponse(err, "GET /api/admin/overview");
  }
}
