import { z } from "zod";
import { getMarketplaceForUrl } from "@/lib/utils/marketplaces";
import { sanitizeUrl } from "@/lib/utils/url";

export const urlSchema = z
  .string()
  .trim()
  .max(2000)
  .refine((v) => sanitizeUrl(v) !== null, "Enter a valid http(s) URL")
  .refine(
    (v) => {
      const normalized = sanitizeUrl(v);
      return normalized !== null && getMarketplaceForUrl(normalized) !== null;
    },
    "Use a URL from one of the supported marketplaces",
  )
  .transform((v) => sanitizeUrl(v) as string);

const frequency = z.union([z.literal(1), z.literal(6), z.literal(12), z.literal(24)]);
const channel = z.enum(["telegram", "email", "discord"]);

export const conditionsSchema = z.object({
  priceBelow: z.number().positive().optional(),
  discountAbove: z.number().min(1).max(95).optional(),
  lowestEver: z.boolean().default(false),
});

const imageUrl = z
  .string()
  .trim()
  .max(2000)
  .refine((v) => v === "" || sanitizeUrl(v) !== null, "Image must be an http(s) URL");

const identityText = (max: number) => z.string().trim().max(max).optional().default("");

export const createProductSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(200),
  brand: identityText(120),
  model: identityText(160),
  variant: identityText(160),
  gtin: identityText(32),
  mpn: identityText(80),
  imageUrl: imageUrl.optional().default(""),
  category: z.string().trim().max(60).optional().default("General"),
  targetPrice: z.number({ error: "Target price is required" }).positive("Must be greater than 0"),
  checkFrequencyHours: frequency.default(6),
  alertChannels: z.array(channel).min(1, "Pick at least one channel").default(["telegram"]),
  conditions: conditionsSchema.default({ lowestEver: false }),
  urls: z.array(urlSchema).length(1, "Add one primary product URL to find other stores automatically"),
});

export const updateProductSchema = z
  .object({
    name: z.string().trim().min(2).max(200),
    brand: identityText(120),
    model: identityText(160),
    variant: identityText(160),
    gtin: identityText(32),
    mpn: identityText(80),
    imageUrl,
    category: z.string().trim().max(60),
    targetPrice: z.number().positive(),
    checkFrequencyHours: frequency,
    alertChannels: z.array(channel).min(1),
    conditions: conditionsSchema,
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Nothing to update");

export const addSourceSchema = z.object({ url: urlSchema });

export const listProductsQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  status: z.enum(["active", "paused"]).optional(),
  store: z.string().trim().min(1).max(80).optional(),
  sort: z.enum(["recent", "drop", "target", "name"]).default("recent"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12),
});

export const historyQuerySchema = z.object({
  range: z.enum(["7d", "30d", "90d", "all"]).default("30d"),
});

export const alertsQuerySchema = z.object({
  channel: z.enum(["telegram", "email", "discord"]).optional(),
  productId: z.string().optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});

export type CreateProductInput = z.input<typeof createProductSchema>;
export type CreateProductParsed = z.output<typeof createProductSchema>;
