import { NextResponse, type NextRequest } from "next/server";
import { handle, ApiError, readJson } from "@/lib/api";
import { hashPassword } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { SESSION_COOKIE, sessionCookieOptions, signSession } from "@/lib/jwt";
import { toUserDTO } from "@/lib/services/userService";
import { rateLimit } from "@/lib/utils/rateLimit";
import { signupSchema } from "@/lib/validators/auth";
import { User } from "@/models/User";

export const runtime = "nodejs";

export const POST = handle(async (req: NextRequest) => {
  rateLimit(req, "signup", 5, 60_000);
  const input = signupSchema.parse(await readJson(req));
  await connectDB();
  const exists = await User.exists({ email: input.email });
  if (exists) throw new ApiError(409, "An account with this email already exists", "email_taken");
  const user = await User.create({
    name: input.name,
    email: input.email,
    passwordHash: await hashPassword(input.password),
  });
  const token = await signSession(String(user._id));
  const res = NextResponse.json({ data: toUserDTO(user.toObject()) }, { status: 201 });
  res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions);
  return res;
});
