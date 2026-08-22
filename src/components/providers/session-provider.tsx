"use client";

import { SessionProvider as NextAuthSessionProvider } from "next-auth/react";
import { useSession as useNextAuthSession } from "next-auth/react";
import type { Session } from "next-auth";
import type { User } from "@/lib/types";

export function SessionProvider({
  children,
  session,
}: {
  children: React.ReactNode;
  session?: Session | null;
}) {
  return (
    <NextAuthSessionProvider session={session}>{children}</NextAuthSessionProvider>
  );
}

export function useSession() {
  const { data, status } = useNextAuthSession();
  const user: User | null = data?.user
    ? {
        id: data.user.id,
        name: data.user.name ?? "",
        email: data.user.email ?? "",
        avatarUrl: data.user.avatarUrl ?? data.user.image ?? undefined,
        phone: data.user.phone,
        role: data.user.role,
        createdAt: "",
      }
    : null;

  return {
    user,
    hydrated: status !== "loading",
    isAdmin: user?.role === "ADMIN",
  };
}
