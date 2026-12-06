import { NextResponse } from "next/server";
import { createBooking, listBookings } from "@/lib/db/repository";
import { requireUser } from "@/lib/auth-guard";
import { errorResponse, readJson } from "@/lib/http";
import type { BookingKind } from "@/lib/types";

export async function GET() {
  const { session, error } = await requireUser();
  if (error) return error;
  const data =
    session.user.role === "ADMIN"
      ? await listBookings()
      : await listBookings(session.user.id);
  return NextResponse.json({ data });
}

export async function POST(req: Request) {
  const { session, error } = await requireUser();
  if (error) return error;
  try {
    const body = await readJson<{
      campingSiteId: string;
      kind?: BookingKind;
      plotIds?: string[];
      rooms?: { id: string; guests: number }[];
      ratePlanId?: string | null;
      checkIn: string;
      checkOut: string;
      guests: number;
      tents?: number;
      equipment?: { id: string; qty: number }[];
      contact: { name: string; phone: string; email: string; note?: string };
    }>(req);
    const booking = await createBooking({
      userId: session.user.id,
      campingSiteId: body.campingSiteId,
      kind: body.kind === "ROOM" ? "ROOM" : "CAMPING",
      plotIds: body.plotIds ?? [],
      rooms: body.rooms ?? [],
      ratePlanId: body.ratePlanId,
      checkIn: body.checkIn,
      checkOut: body.checkOut,
      guests: body.guests,
      tents: body.tents,
      equipment: body.equipment,
      contact: body.contact,
      source: "ONLINE",
    });
    return NextResponse.json({ data: booking }, { status: 201 });
  } catch (err) {
    return errorResponse(err, "POST /api/bookings");
  }
}
