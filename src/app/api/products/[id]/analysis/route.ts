import type { NextRequest } from "next/server";
import { ApiError, handle, ok, type RouteContext } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { analyzeDeal } from "@/lib/services/dealAnalysis";
import { getOwnedProduct, getSeries } from "@/lib/services/productService";
import { PriceHistory } from "@/models/PriceHistory";

export const runtime = "nodejs";

export const GET = handle(async (_req: NextRequest, ctx: RouteContext<{ id: string }>) => {
  const user = await requireUser();
  await connectDB();
  const { id } = await ctx.params;
  const product = await getOwnedProduct(id, user._id);
  const series = await getSeries(product._id);
  const analysis = analyzeDeal({
    series,
    targetPrice: product.targetPrice,
    currentPrice: product.currentPrice,
    dataPoints: await PriceHistory.countDocuments({ productId: product._id }),
  });
  if (!analysis) throw new ApiError(404, "No price data yet for this product", "no_data");
  return ok(analysis);
});
