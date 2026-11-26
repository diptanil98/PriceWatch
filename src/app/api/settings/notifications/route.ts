import type { NextRequest } from "next/server";
import { ApiError, handle, ok, readJson } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { toUserDTO } from "@/lib/services/userService";
import { notificationsSchema } from "@/lib/validators/settings";
import { User, type IUser } from "@/models/User";

export const runtime = "nodejs";

export const PATCH = handle(async (req: NextRequest) => {
  const user = await requireUser();
  const input = notificationsSchema.parse(await readJson(req));
  await connectDB();
  const set: Record<string, unknown> = {
    "notificationPrefs.telegram": input.telegram,
    "notificationPrefs.email": input.email,
    "notificationPrefs.discord": input.discord,
  };
  if (input.discordWebhookUrl !== undefined) set.discordWebhookUrl = input.discordWebhookUrl;
  const updated = await User.findByIdAndUpdate(user._id, { $set: set }, { new: true }).lean<IUser>();
  if (!updated) throw new ApiError(404, "User not found", "not_found");
  return ok(toUserDTO(updated));
});
