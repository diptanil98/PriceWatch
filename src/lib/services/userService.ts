import type { IUser } from "@/models/User";
import type { UserDTO } from "@/types";

/** Never exposes passwordHash, telegram codes or chat ids. */
export function toUserDTO(u: IUser): UserDTO {
  return {
    id: String(u._id),
    name: u.name,
    email: u.email,
    plan: u.plan,
    telegramConnected: Boolean(u.telegramChatId),
    notificationPrefs: {
      telegram: u.notificationPrefs?.telegram ?? true,
      email: u.notificationPrefs?.email ?? false,
      discord: u.notificationPrefs?.discord ?? false,
    },
    discordWebhookUrl: u.discordWebhookUrl ?? "",
    createdAt: u.createdAt.toISOString(),
  };
}
