import { NextResponse } from "next/server";
import { getReviews } from "@/lib/db/repository";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const data = await getReviews(id);
  return NextResponse.json({ data });
}
