import type { Types } from "mongoose";
import type { Frequency } from "@/types";
import type { IProduct } from "@/models/Product";
import { Product } from "@/models/Product";
import { ProductSource } from "@/models/ProductSource";

const HOUR_MS = 3_600_000;

/** Mark all sources for a product as in progress and schedule the next attempt. */
export async function markProductCheckStarted(
  product: Pick<IProduct, "_id" | "checkFrequencyHours">,
  attemptedAt = new Date(),
): Promise<Date> {
  const nextCheckAt = new Date(attemptedAt.getTime() + product.checkFrequencyHours * HOUR_MS);
  await Promise.all([
    Product.updateOne({ _id: product._id }, { $set: { nextCheckAt } }),
    ProductSource.updateMany(
      { productId: product._id },
      {
        $set: {
          checkStatus: "checking",
          lastAttemptAt: attemptedAt,
          nextCheckAt,
        },
        $unset: { lastErrorCode: "", lastErrorMessage: "", lastErrorStatus: "" },
      },
    ),
  ]);
  return nextCheckAt;
}

export async function recordSourceCheckFailure(input: {
  productId: Types.ObjectId;
  sourceId: Types.ObjectId;
  errorCode: string;
  errorMessage: string;
  errorStatus?: number;
  failedAt?: Date;
}): Promise<void> {
  const failedAt = input.failedAt ?? new Date();
  const [product, source] = await Promise.all([
    Product.findById(input.productId).select("nextCheckAt checkFrequencyHours").lean(),
    ProductSource.findOne({ _id: input.sourceId, productId: input.productId }),
  ]);
  if (!product || !source) return;

  const nextCheckAt = product.nextCheckAt ?? new Date(failedAt.getTime() + product.checkFrequencyHours * HOUR_MS);
  source.checkStatus = "failed";
  source.lastAttemptAt = failedAt;
  source.nextCheckAt = nextCheckAt;
  source.lastErrorCode = input.errorCode;
  source.lastErrorMessage = input.errorMessage.slice(0, 240);
  source.lastErrorStatus = input.errorStatus;
  source.consecutiveFailures = (source.consecutiveFailures ?? 0) + 1;
  await source.save();
}
