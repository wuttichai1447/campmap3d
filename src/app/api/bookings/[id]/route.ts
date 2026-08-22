import { NextResponse } from "next/server";
import { getBooking, updateBookingStatus } from "@/lib/db/repository";
import { requireUser } from "@/lib/auth-guard";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { session, error } = await requireUser();
  if (error) return error;
  const { id } = await params;
  const booking = await getBooking(id);
  if (!booking)
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (session.user.role !== "ADMIN" && booking.userId !== session.user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  return NextResponse.json({ data: booking });
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { session, error } = await requireUser();
  if (error) return error;
  const { id } = await params;
  const existing = await getBooking(id);
  if (!existing)
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (session.user.role !== "ADMIN" && existing.userId !== session.user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = (await req.json()) as {
    status: "CANCELLED" | "CONFIRMED" | "COMPLETED" | "PENDING";
  };
  if (session.user.role !== "ADMIN" && body.status !== "CANCELLED") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const booking = await updateBookingStatus(id, body.status);
  return NextResponse.json({ data: booking });
}
