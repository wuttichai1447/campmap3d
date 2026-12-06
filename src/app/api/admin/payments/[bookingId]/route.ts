import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-guard";
import { getPaymentSlip, verifyPayment } from "@/lib/db/repository";
import { errorResponse, readJson } from "@/lib/http";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ bookingId: string }> },
) {
  const { error } = await requireAdmin();
  if (error) return error;
  const { bookingId } = await params;
  const slipImage = await getPaymentSlip(bookingId);
  if (!slipImage)
    return NextResponse.json({ error: "ไม่พบสลิป" }, { status: 404 });
  return NextResponse.json({ data: { slipImage } });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ bookingId: string }> },
) {
  const { session, error } = await requireAdmin();
  if (error) return error;
  try {
    const { bookingId } = await params;
    const body = await readJson<{ approve: boolean; note?: string }>(req);
    const booking = await verifyPayment(bookingId, Boolean(body.approve), {
      note: body.note,
      actorId: session.user.id,
    });
    return NextResponse.json({ data: booking });
  } catch (err) {
    return errorResponse(err, "POST /api/admin/payments/[bookingId]");
  }
}
