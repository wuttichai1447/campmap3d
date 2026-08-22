import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/auth.config";

const { auth } = NextAuth(authConfig);

export default auth((req) => {
  const { pathname } = req.nextUrl;
  const role = req.auth?.user?.role;
  const loggedIn = Boolean(req.auth?.user?.id);

  const needsAdmin =
    pathname.startsWith("/admin") || pathname.startsWith("/api/admin");
  const needsUser =
    pathname.startsWith("/dashboard") || pathname.startsWith("/checkout");

  if (needsAdmin && role !== "ADMIN") {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const login = new URL("/login", req.nextUrl.origin);
    login.searchParams.set("next", pathname);
    return NextResponse.redirect(login);
  }

  if (needsUser && !loggedIn) {
    const login = new URL("/login", req.nextUrl.origin);
    login.searchParams.set("next", pathname);
    return NextResponse.redirect(login);
  }
});

export const config = {
  matcher: [
    "/admin/:path*",
    "/api/admin/:path*",
    "/dashboard/:path*",
    "/checkout/:path*",
  ],
};
