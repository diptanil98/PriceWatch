import { handle, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth";

export const runtime = "nodejs";

export const GET = handle(async () => {
  const user = await requireUser();
  const pending =
    !!user.telegramVerifyCode &&
    !!user.telegramVerifyExpiresAt &&
    user.telegramVerifyExpiresAt.getTime() > Date.now();
  return ok({
    connected: Boolean(user.telegramChatId),
    pendingCode: pending ? user.telegramVerifyCode : null,
    expiresAt: pending && user.telegramVerifyExpiresAt ? user.telegramVerifyExpiresAt.toISOString() : null,
    botUsername: process.env.TELEGRAM_BOT_USERNAME ?? "PriceWatchBot",
  });
});
