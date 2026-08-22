import type { NextAuthConfig } from "next-auth";

/**
 * Edge-safe Auth.js config (middleware). Do not import Prisma or bcrypt here.
 */
export const authConfig = {
  trustHost: true,
  secret: process.env.AUTH_SECRET,
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 14 },
  pages: {
    signIn: "/login",
  },
  providers: [],
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.phone = user.phone;
        token.avatarUrl = user.avatarUrl ?? user.image ?? undefined;
      }
      if (trigger === "update" && session) {
        if (typeof session.name === "string") token.name = session.name;
        if (typeof session.phone === "string") token.phone = session.phone;
        if (typeof session.email === "string") token.email = session.email;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = String(token.id ?? "");
        session.user.role = (token.role as "USER" | "ADMIN") ?? "USER";
        session.user.phone = token.phone as string | undefined;
        session.user.avatarUrl = token.avatarUrl as string | undefined;
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
