import { z } from "zod";

export const profileSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email")),
});

export const notificationsSchema = z.object({
  telegram: z.boolean(),
  email: z.boolean(),
  discord: z.boolean(),
  discordWebhookUrl: z
    .string()
    .trim()
    .max(500)
    .refine((v) => {
      if (v === "") return true;
      try {
        const u = new URL(v);
        return u.protocol === "https:";
      } catch {
        return false;
      }
    }, "Webhook must be an https URL")
    .optional(),
});

export const priceUpdateSchema = z.object({
  productId: z.string().min(1),
  sourceId: z.string().min(1),
  price: z.number().positive(),
});

export const priceCheckFailureSchema = z.object({
  productId: z.string().min(1),
  sourceId: z.string().min(1),
  errorCode: z.enum([
    "blocked_403",
    "rate_limited_429",
    "network_unreachable",
    "timeout",
    "price_not_found",
    "unsupported_store",
    "store_error",
  ]),
  errorMessage: z.string().trim().min(1).max(240),
  errorStatus: z.number().int().min(400).max(599).optional(),
});

export const telegramLinkSchema = z.object({
  code: z.string().trim().toUpperCase().length(6),
  chatId: z.union([z.string().min(1), z.number()]).transform(String),
});

export const simulatePriceSchema = z.object({
  productId: z.string().min(1),
  /** Exact price. If omitted a random move is generated. */
  price: z.number().positive().optional(),
  /** Target a specific source; defaults to the first one. */
  sourceId: z.string().optional(),
  /** Percentage move relative to the current price, e.g. -15 for a 15% drop. */
  changePercent: z.number().min(-90).max(300).optional(),
});
