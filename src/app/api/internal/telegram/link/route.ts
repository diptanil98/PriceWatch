import type { NextRequest } from "next/server";
import { ApiError, handle, ok, readJson } from "@/lib/api";
import { requireInternalKey } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { telegramLinkSchema } from "@/lib/validators/settings";
import { User } from "@/models/User";

export const runtime = "nodejs";

export const POST = handle(async (req: NextRequest) => {
  requireInternalKey(req);
  const { code, chatId } = telegramLinkSchema.parse(await readJson(req));
  await connectDB();
  const user = await User.findOneAndUpdate(
    { telegramVerifyCode: code, telegramVerifyExpiresAt: { $gt: new Date() } },
    {
      $set: { telegramChatId: chatId, "notificationPrefs.telegram": true },
      $unset: { telegramVerifyCode: "", telegramVerifyExpiresAt: "" },
    },
    { new: true },
  );
  if (!user) throw new ApiError(400, "Invalid or expired code", "invalid_code");
  return ok({ linked: true, name: user.name });
});
