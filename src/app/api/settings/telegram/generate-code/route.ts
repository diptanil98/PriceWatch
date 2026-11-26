import { randomInt } from "node:crypto";
import { handle, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { User } from "@/models/User";

export const runtime = "nodejs";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const TTL_MS = 10 * 60_000;

function makeCode(): string {
  return Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
}

export const POST = handle(async () => {
  const user = await requireUser();
  await connectDB();
  let code = makeCode();
  while (await User.exists({ telegramVerifyCode: code })) code = makeCode();
  const expiresAt = new Date(Date.now() + TTL_MS);
  await User.updateOne(
    { _id: user._id },
    { $set: { telegramVerifyCode: code, telegramVerifyExpiresAt: expiresAt } },
  );
  const bot = process.env.TELEGRAM_BOT_USERNAME ?? "PriceWatchBot";
  return ok({
    code,
    expiresAt: expiresAt.toISOString(),
    deepLink: `https://t.me/${bot}?start=${code}`,
    botUsername: bot,
  });
});
