import { NextResponse } from "next/server";
import { getPlots } from "@/lib/db/repository";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const plots = await getPlots(id);
  return NextResponse.json({ data: plots });
}
