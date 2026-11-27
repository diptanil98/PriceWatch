import type { Types } from "mongoose";
import { ApiError } from "@/lib/api";
import { analyzeDeal } from "@/lib/services/dealAnalysis";
import { getSeries } from "@/lib/services/productService";
import { formatINR } from "@/lib/utils/format";
import { Alert } from "@/models/Alert";
import { PriceHistory } from "@/models/PriceHistory";
import { Product, type IProduct } from "@/models/Product";
import { ProductSource } from "@/models/ProductSource";
import { User, type IUser } from "@/models/User";
import type { Channel, DealAnalysis } from "@/types";

const HOUR_MS = 3_600_000;

export interface DispatchInfo {
  channel: Channel;
  message: string;
  telegramChatId: string | null;
  discordWebhookUrl: string | null;
  email: string | null;
}

export interface PriceUpdateResult {
  alertTriggered: boolean;
  reasons: string[];
  analysis: DealAnalysis | null;
  dispatch: DispatchInfo[];
}

export function buildAlertMessage(
  product: Pick<IProduct, "name" | "targetPrice">,
  oldPrice: number,
  newPrice: number,
  store: string,
  reasons: string[],
): string {
  const savings = Math.max(0, oldPrice - newPrice);
  const pct = oldPrice > 0 ? ((savings / oldPrice) * 100).toFixed(1) : "0.0";
  return [
    `🔥 PRICE DROP ALERT — ${product.name}`,
    `Store: ${store}`,
    `Previous: ${formatINR(oldPrice)} → Now: ${formatINR(newPrice)}`,
    `You save: ${formatINR(savings)} (${pct}%)`,
    `Target: ${formatINR(product.targetPrice)}`,
    `Why: ${reasons.join("; ")}`,
  ].join("\n");
}

/**
 * Core price ingestion used by both the n8n-facing internal API and the dev simulator.
 * Saves history, refreshes source/product aggregates, evaluates alert rules with
 * duplicate suppression and records Alert documents.
 */
export async function processPriceUpdate(params: {
  productId: Types.ObjectId;
  sourceId: Types.ObjectId;
  price: number;
  checkedAt?: Date;
}): Promise<PriceUpdateResult> {
  const { productId, sourceId, price } = params;
  const checkedAt = params.checkedAt ?? new Date();

  const product = await Product.findById(productId).lean<IProduct>();
  if (!product) throw new ApiError(404, "Product not found", "not_found");
  const source = await ProductSource.findOne({ _id: sourceId, productId });
  if (!source) throw new ApiError(404, "Source not found for this product", "not_found");

  const previousBest = product.currentPrice;
  const previousLowest = product.lowestPrice;
  const nextCheckAt = new Date(checkedAt.getTime() + product.checkFrequencyHours * HOUR_MS);

  await PriceHistory.create({ productId, sourceId, price, checkedAt });
  source.currentPrice = price;
  source.lastCheckedAt = checkedAt;
  source.lastAttemptAt = checkedAt;
  source.checkStatus = "updated";
  source.nextCheckAt = nextCheckAt;
  source.lastErrorCode = undefined;
  source.lastErrorMessage = undefined;
  source.lastErrorStatus = undefined;
  source.consecutiveFailures = 0;
  await source.save();

  const sources = await ProductSource.find({ productId }).lean();
  const prices = sources.map((s) => s.currentPrice).filter((v): v is number => v != null);
  const newBest = Math.min(...prices);
  const lowest = Math.min(previousLowest ?? price, price);
  const highest = Math.max(product.highestPrice ?? price, price);

  const update: Record<string, unknown> = {
    currentPrice: newBest,
    lowestPrice: lowest,
    highestPrice: highest,
    lastCheckedAt: checkedAt,
    nextCheckAt,
  };

  // ---- alert evaluation ----
  const reasons: string[] = [];
  if (newBest <= product.targetPrice) reasons.push(`Target price ${formatINR(product.targetPrice)} met`);
  const c = product.conditions;
  if (c?.priceBelow != null && newBest < c.priceBelow) {
    reasons.push(`Price below ${formatINR(c.priceBelow)}`);
  }
  if (c?.discountAbove != null && highest > 0) {
    const discount = ((highest - newBest) / highest) * 100;
    if (discount >= c.discountAbove) {
      reasons.push(`Discount ${discount.toFixed(0)}% exceeds ${c.discountAbove}%`);
    }
  }
  if (c?.lowestEver && previousLowest != null && newBest < previousLowest) {
    reasons.push("New all-time low");
  }

  const series = await getSeries(productId);
  const analysis = analyzeDeal({
    series,
    targetPrice: product.targetPrice,
    currentPrice: newBest,
    dataPoints: await PriceHistory.countDocuments({ productId }),
  });

  const result: PriceUpdateResult = { alertTriggered: false, reasons, analysis, dispatch: [] };
  const isPaused = product.status === "paused";
  const lastAlerted = product.lastAlertedPrice;

  if (reasons.length === 0) {
    // conditions no longer met: re-arm for the next alert
    if (lastAlerted != null) update.$unset = { lastAlertedPrice: "" };
  } else if (!isPaused && (lastAlerted == null || newBest < lastAlerted)) {
    const user = await User.findById(product.userId).lean<IUser>();
    if (user) {
      const channels = product.alertChannels.filter((ch) => user.notificationPrefs?.[ch] !== false);
      const oldPrice = previousBest ?? newBest;
      const savings = Math.max(0, oldPrice - newBest);
      const dropPercent = oldPrice > 0 ? Math.round((savings / oldPrice) * 1000) / 10 : 0;
      const message = buildAlertMessage(product, oldPrice, newBest, source.store, reasons);
      if (channels.length > 0) {
        await Alert.insertMany(
          channels.map((channel) => ({
            userId: product.userId,
            productId,
            oldPrice,
            newPrice: newBest,
            savings,
            dropPercent,
            channel,
            message,
            sentAt: new Date(),
          })),
        );
        update.lastAlertedPrice = newBest;
        result.alertTriggered = true;
        result.dispatch = channels.map((channel) => ({
          channel,
          message,
          telegramChatId: user.telegramChatId ?? null,
          discordWebhookUrl: user.discordWebhookUrl || null,
          email: user.email,
        }));
      }
    }
  }

  const { $unset, ...$set } = update as { $unset?: Record<string, string> } & Record<string, unknown>;
  await Product.updateOne({ _id: productId }, { $set, ...($unset ? { $unset } : {}) });
  return result;
}
