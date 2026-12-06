import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-guard";
import {
  adminUpdateBooking,
  type AdminBookingAction,
} from "@/lib/db/repository";
import { errorResponse, readJson } from "@/lib/http";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { session, error } = await requireAdmin();
  if (error) return error;
  try {
    const { id } = await params;
    const body = await readJson<AdminBookingAction>(req);
    const booking = await adminUpdateBooking(id, body, session.user.id);
    if (!booking)
      return NextResponse.json({ error: "ไม่พบการจอง" }, { status: 404 });
    return NextResponse.json({ data: booking });
  } catch (err) {
    return errorResponse(err, "PATCH /api/admin/bookings/[id]");
  }
}
