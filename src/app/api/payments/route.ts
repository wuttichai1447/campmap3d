import { NextResponse } from "next/server";
import {
  BookingConflictError,
  createPayment,
  getBooking,
} from "@/lib/db/repository";
import { requireUser } from "@/lib/auth-guard";
import type { PaymentMethod } from "@/lib/types";

export async function POST(req: Request) {
  const { session, error } = await requireUser();
  if (error) return error;
  const body = (await req.json()) as {
    bookingId: string;
    method: PaymentMethod;
    amount: number;
  };
  if (!body.bookingId || !body.method) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }
  const booking = await getBooking(body.bookingId);
  if (!booking)
    return NextResponse.json({ error: "ไม่พบการจอง" }, { status: 404 });
  if (session.user.role !== "ADMIN" && booking.userId !== session.user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  try {
    const payment = await createPayment(
      booking.id,
      body.method,
      body.amount ?? booking.total,
    );
    return NextResponse.json({ data: payment }, { status: 201 });
  } catch (err) {
    if (err instanceof BookingConflictError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    throw err;
  }
}
