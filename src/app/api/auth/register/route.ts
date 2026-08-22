import { NextResponse } from "next/server";
import { hash } from "bcryptjs";
import { createUser, findUserByEmail } from "@/lib/db/repository";

export async function POST(req: Request) {
  const body = (await req.json()) as {
    name?: string;
    email?: string;
    password?: string;
    phone?: string;
  };
  const name = body.name?.trim() ?? "";
  const email = body.email?.trim().toLowerCase() ?? "";
  const password = body.password ?? "";
  if (!name || !email || password.length < 6) {
    return NextResponse.json(
      { error: "กรอกชื่อ อีเมล และรหัสผ่านอย่างน้อย 6 ตัวอักษร" },
      { status: 400 },
    );
  }
  const exists = await findUserByEmail(email);
  if (exists) {
    return NextResponse.json({ error: "อีเมลนี้ถูกใช้งานแล้ว" }, { status: 409 });
  }
  const user = await createUser({
    name,
    email,
    passwordHash: await hash(password, 10),
    phone: body.phone,
  });
  return NextResponse.json({ data: { id: user.id } }, { status: 201 });
}
