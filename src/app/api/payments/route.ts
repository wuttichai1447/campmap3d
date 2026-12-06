import { NextResponse } from "next/server";
import { createPayment, getBooking } from "@/lib/db/repository";
import { requireUser } from "@/lib/auth-guard";
import { errorResponse, readJson } from "@/lib/http";
import type { PaymentMethod } from "@/lib/types";

const CUSTOMER_METHODS: PaymentMethod[] = ["QR", "TRANSFER", "CARD"];

export async function POST(req: Request) {
  const { session, error } = await requireUser();
  if (error) return error;
  try {
    const body = await readJson<{
      bookingId: string;
      method: PaymentMethod;
      slipImage?: string;
    }>(req);
    if (!body.bookingId || !CUSTOMER_METHODS.includes(body.method)) {
      return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
    }
    const booking = await getBooking(body.bookingId);
    if (!booking)
      return NextResponse.json({ error: "ไม่พบการจอง" }, { status: 404 });
    if (session.user.role !== "ADMIN" && booking.userId !== session.user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const payment = await createPayment(booking.id, body.method, {
      slipImage: body.slipImage,
    });
    return NextResponse.json({ data: payment }, { status: 201 });
  } catch (err) {
    return errorResponse(err, "POST /api/payments");
  }
}
