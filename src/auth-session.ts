import NextAuth from "next-auth";
import { authConfig } from "@/auth.config";

/** JWT session helper for RSC. Does not import Prisma or bcrypt. */
export const { auth } = NextAuth(authConfig);
