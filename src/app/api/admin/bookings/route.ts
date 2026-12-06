import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-guard";
import { createBooking, listBookings } from "@/lib/db/repository";
import { errorResponse, readJson } from "@/lib/http";
import type {
  BookingKind,
  BookingSource,
  BookingStatus,
  PaymentMethod,
} from "@/lib/types";

export async function GET(req: Request) {
  const { error } = await requireAdmin();
  if (error) return error;
  try {
    const p = new URL(req.url).searchParams;
    const data = await listBookings({
      campId: p.get("campId") || undefined,
      status: (p.get("status") as BookingStatus) || undefined,
      kind: (p.get("kind") as BookingKind) || undefined,
      q: p.get("q")?.trim() || undefined,
      from: p.get("from") || undefined,
      to: p.get("to") || undefined,
    });
    return NextResponse.json({ data });
  } catch (err) {
    return errorResponse(err, "GET /api/admin/bookings");
  }
}

/** Manual booking from walk-in / phone / LINE / Facebook. */
export async function POST(req: Request) {
  const { session, error } = await requireAdmin();
  if (error) return error;
  try {
    const body = await readJson<{
      campingSiteId: string;
      kind: BookingKind;
      plotIds?: string[];
      rooms?: { id: string; guests: number }[];
      ratePlanId?: string | null;
      checkIn: string;
      checkOut: string;
      guests: number;
      tents?: number;
      contact: { name: string; phone: string; email?: string; note?: string };
      source: BookingSource;
      status?: "PENDING" | "CONFIRMED";
      paidWith?: PaymentMethod | null;
      adminNote?: string;
    }>(req);
    const booking = await createBooking({
      ...body,
      userId: session.user.id,
      serviceFee: 0,
      paidWith: body.paidWith ?? undefined,
      actorId: session.user.id,
      source: body.source === "ONLINE" ? "OTHER" : body.source,
    });
    return NextResponse.json({ data: booking }, { status: 201 });
  } catch (err) {
    return errorResponse(err, "POST /api/admin/bookings");
  }
}
