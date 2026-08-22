import { NextResponse } from "next/server";
import {
  BookingConflictError,
  createBooking,
  listBookings,
} from "@/lib/db/repository";
import { requireUser } from "@/lib/auth-guard";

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
  const body = (await req.json()) as {
    campingSiteId: string;
    plotIds: string[];
    checkIn: string;
    checkOut: string;
    guests: number;
    tents: number;
    equipment?: { id: string; qty: number }[];
    contact: { name: string; phone: string; email: string; note?: string };
  };
  try {
    const booking = await createBooking({
      userId: session.user.id,
      campingSiteId: body.campingSiteId,
      plotIds: body.plotIds ?? [],
      checkIn: body.checkIn,
      checkOut: body.checkOut,
      guests: body.guests,
      tents: body.tents,
      equipment: body.equipment,
      contact: body.contact,
    });
    return NextResponse.json({ data: booking }, { status: 201 });
  } catch (err) {
    if (err instanceof BookingConflictError) {
      const status = err.code === "INVALID" ? 400 : 409;
      return NextResponse.json({ error: err.message, code: err.code }, { status });
    }
    throw err;
  }
}
