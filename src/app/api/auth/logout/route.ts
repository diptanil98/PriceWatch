import { NextResponse } from "next/server";
import { handle } from "@/lib/api";
import { SESSION_COOKIE } from "@/lib/jwt";

export const runtime = "nodejs";

export const POST = handle(async () => {
  const res = NextResponse.json({ data: { success: true } });
  res.cookies.set(SESSION_COOKIE, "", { path: "/", maxAge: 0 });
  return res;
});
