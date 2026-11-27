import type { NextRequest } from "next/server";
import { ApiError, handle, ok, parseObjectId, type RouteContext } from "@/lib/api";
import { requireInternalKey } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Product, type IProduct } from "@/models/Product";
import { ProductSource, type IProductSource } from "@/models/ProductSource";
import { markProductCheckStarted } from "@/lib/services/priceCheckStatus";

export const runtime = "nodejs";

/** Return a single product in the same shape as /api/internal/products/due. */
export const GET = handle(async (req: NextRequest, ctx: RouteContext<{ id: string }>) => {
  requireInternalKey(req);
  await connectDB();

  const { id } = await ctx.params;
  const product = await Product.findById(parseObjectId(id)).lean<IProduct>();
  if (!product) throw new ApiError(404, "Product not found", "not_found");

  await markProductCheckStarted(product);
  const sources = await ProductSource.find({ productId: product._id }).lean<IProductSource[]>();
  const item = {
    productId: String(product._id),
    name: product.name,
    userId: String(product.userId),
    targetPrice: product.targetPrice,
    currentPrice: product.currentPrice ?? null,
    checkFrequencyHours: product.checkFrequencyHours,
    sources: sources.map((source) => ({
      sourceId: String(source._id),
      store: source.store,
      url: source.url,
    })),
  };

  return ok({ count: 1, products: [item] });
});
