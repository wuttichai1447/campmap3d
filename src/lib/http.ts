import "server-only";

import { NextResponse } from "next/server";
import { BookingConflictError } from "@/lib/db/repository";

const STATUS: Record<BookingConflictError["code"], number> = {
  INVALID: 400,
  AUTH: 401,
  PLOT_CLOSED: 409,
  PLOT_TAKEN: 409,
  ROOM_TAKEN: 409,
  EQUIPMENT_UNAVAILABLE: 409,
};

export function errorResponse(err: unknown, context: string) {
  if (err instanceof BookingConflictError) {
    return NextResponse.json(
      { error: err.message, code: err.code },
      { status: STATUS[err.code] },
    );
  }
  console.error(`[${context}]`, err);
  return NextResponse.json(
    { error: "ระบบขัดข้องชั่วคราว กรุณาลองใหม่อีกครั้ง" },
    { status: 500 },
  );
}

export async function readJson<T>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new BookingConflictError("INVALID", "ข้อมูลไม่ถูกต้อง");
  }
}
