import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth-guard";
import { updateUser } from "@/lib/db/repository";

export async function PATCH(req: Request) {
  const { session, error } = await requireUser();
  if (error) return error;
  const body = (await req.json()) as {
    name?: string;
    phone?: string;
    email?: string;
  };
  const user = await updateUser(session.user.id, body);
  return NextResponse.json({
    data: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone ?? undefined,
    },
  });
}
