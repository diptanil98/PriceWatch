import type { NextRequest } from "next/server";
import { ApiError, handle, ok, readJson } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { toUserDTO } from "@/lib/services/userService";
import { profileSchema } from "@/lib/validators/settings";
import { User, type IUser } from "@/models/User";

export const runtime = "nodejs";

export const PATCH = handle(async (req: NextRequest) => {
  const user = await requireUser();
  const input = profileSchema.parse(await readJson(req));
  await connectDB();
  if (input.email !== user.email && (await User.exists({ email: input.email }))) {
    throw new ApiError(409, "That email is already in use", "email_taken");
  }
  const updated = await User.findByIdAndUpdate(user._id, { $set: input }, { new: true }).lean<IUser>();
  if (!updated) throw new ApiError(404, "User not found", "not_found");
  return ok(toUserDTO(updated));
});
