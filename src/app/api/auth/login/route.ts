import { NextResponse, type NextRequest } from "next/server";
import { handle, ApiError, readJson } from "@/lib/api";
import { verifyPassword } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { SESSION_COOKIE, sessionCookieOptions, signSession } from "@/lib/jwt";
import { toUserDTO } from "@/lib/services/userService";
import { rateLimit } from "@/lib/utils/rateLimit";
import { loginSchema } from "@/lib/validators/auth";
import { User, type IUser } from "@/models/User";

export const runtime = "nodejs";

export const POST = handle(async (req: NextRequest) => {
  rateLimit(req, "login", 10, 60_000);
  const input = loginSchema.parse(await readJson(req));
  await connectDB();
  const user = await User.findOne({ email: input.email }).lean<IUser>();
  const valid = user ? await verifyPassword(input.password, user.passwordHash) : false;
  if (!user || !valid) throw new ApiError(401, "Invalid email or password", "invalid_credentials");
  const token = await signSession(String(user._id));
  const res = NextResponse.json({ data: toUserDTO(user) });
  res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions);
  return res;
});
