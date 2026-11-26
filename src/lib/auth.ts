import { cookies } from "next/headers";
import { timingSafeEqual } from "node:crypto";
import bcrypt from "bcryptjs";
import type { NextRequest } from "next/server";
import { ApiError } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { SESSION_COOKIE, verifySession } from "@/lib/jwt";
import { User, type IUser } from "@/models/User";

export const hashPassword = (pw: string): Promise<string> => bcrypt.hash(pw, 10);
export const verifyPassword = (pw: string, hash: string): Promise<boolean> =>
  bcrypt.compare(pw, hash);

/** Returns the authenticated user document or null. */
export async function getCurrentUser(): Promise<IUser | null> {
  const store = await cookies();
  const userId = await verifySession(store.get(SESSION_COOKIE)?.value);
  if (!userId) return null;
  await connectDB();
  return User.findById(userId).lean<IUser>();
}

export async function requireUser(): Promise<IUser> {
  const user = await getCurrentUser();
  if (!user) throw new ApiError(401, "Please sign in to continue", "unauthorized");
  return user;
}

/** Guards /api/internal/* with the shared x-api-key header. */
export function requireInternalKey(req: NextRequest): void {
  const expected = process.env.INTERNAL_API_KEY;
  const provided = req.headers.get("x-api-key") ?? "";
  if (!expected) throw new ApiError(500, "INTERNAL_API_KEY is not configured", "misconfigured");
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    throw new ApiError(401, "Invalid API key", "unauthorized");
  }
}
