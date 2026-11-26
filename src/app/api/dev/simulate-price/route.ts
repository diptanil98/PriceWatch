import type { NextRequest } from "next/server";
import { ApiError, handle, ok, parseObjectId, readJson } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { processPriceUpdate } from "@/lib/services/priceUpdate";
import { simulatePriceSchema } from "@/lib/validators/settings";
import { Product, type IProduct } from "@/models/Product";
import { ProductSource, type IProductSource } from "@/models/ProductSource";

export const runtime = "nodejs";

/** Dev-only: simulate a scraper result for one of the signed-in user's products. */
export const POST = handle(async (req: NextRequest) => {
  if (process.env.NODE_ENV === "production") throw new ApiError(404, "Not found", "not_found");
  const user = await requireUser();
  const input = simulatePriceSchema.parse(await readJson(req));
  await connectDB();

  const product = await Product.findOne({
    _id: parseObjectId(input.productId),
    userId: user._id,
  }).lean<IProduct>();
  if (!product) throw new ApiError(404, "Product not found", "not_found");

  const sources = await ProductSource.find({ productId: product._id }).lean<IProductSource[]>();
  const source = input.sourceId
    ? sources.find((s) => String(s._id) === input.sourceId)
    : sources[0];
  if (!source) throw new ApiError(404, "Source not found", "not_found");

  const base = source.currentPrice ?? product.currentPrice ?? product.targetPrice * 1.1;
  let price = input.price;
  if (price === undefined) {
    const pct = input.changePercent ?? (Math.random() * 20 - 12);
    price = Math.max(1, Math.round(base * (1 + pct / 100)));
  }

  const result = await processPriceUpdate({
    productId: product._id,
    sourceId: source._id,
    price,
  });
  return ok({ simulatedPrice: price, sourceId: String(source._id), ...result });
});
