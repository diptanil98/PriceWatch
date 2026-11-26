import type { NextRequest } from "next/server";
import { handle, ok, readJson, type RouteContext } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { computeStats } from "@/lib/services/dealAnalysis";
import { getOwnedProduct, getSeries, hydrateProducts } from "@/lib/services/productService";
import { updateProductSchema } from "@/lib/validators/product";
import { Alert } from "@/models/Alert";
import { PriceHistory } from "@/models/PriceHistory";
import { Product, type IProduct } from "@/models/Product";
import { ProductSource } from "@/models/ProductSource";

export const runtime = "nodejs";
type Ctx = RouteContext<{ id: string }>;

export const GET = handle(async (_req: NextRequest, ctx: Ctx) => {
  const user = await requireUser();
  await connectDB();
  const { id } = await ctx.params;
  const product = await getOwnedProduct(id, user._id);
  const [dto] = await hydrateProducts([product]);
  const series = await getSeries(product._id);
  const stats = computeStats({
    series,
    targetPrice: product.targetPrice,
    currentPrice: product.currentPrice,
    dataPoints: await PriceHistory.countDocuments({ productId: product._id }),
  });
  const priced = dto.sources.filter((s) => s.currentPrice !== null);
  const best = priced.length ? priced.reduce((a, b) => ((a.currentPrice ?? 0) <= (b.currentPrice ?? 0) ? a : b)) : null;
  return ok({ product: dto, stats, bestSourceId: best?.id ?? null });
});

export const PATCH = handle(async (req: NextRequest, ctx: Ctx) => {
  const user = await requireUser();
  const input = updateProductSchema.parse(await readJson(req));
  await connectDB();
  const { id } = await ctx.params;
  const existing = await getOwnedProduct(id, user._id);
  const set: Partial<IProduct> = { ...input };
  if (input.checkFrequencyHours) {
    const base = existing.lastCheckedAt ?? new Date();
    set.nextCheckAt = new Date(base.getTime() + input.checkFrequencyHours * 3_600_000);
  }
  const updated = await Product.findOneAndUpdate(
    { _id: existing._id, userId: user._id },
    { $set: set },
    { new: true },
  ).lean<IProduct>();
  const [dto] = await hydrateProducts(updated ? [updated] : []);
  return ok(dto);
});

export const DELETE = handle(async (_req: NextRequest, ctx: Ctx) => {
  const user = await requireUser();
  await connectDB();
  const { id } = await ctx.params;
  const product = await getOwnedProduct(id, user._id);
  await Promise.all([
    ProductSource.deleteMany({ productId: product._id }),
    PriceHistory.deleteMany({ productId: product._id }),
    Alert.deleteMany({ productId: product._id, userId: user._id }),
    Product.deleteOne({ _id: product._id, userId: user._id }),
  ]);
  return ok({ success: true });
});
