import type { NextRequest } from "next/server";
import { handle, ok } from "@/lib/api";
import { requireInternalKey } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Product, type IProduct } from "@/models/Product";
import { ProductSource, type IProductSource } from "@/models/ProductSource";
import { markProductCheckStarted } from "@/lib/services/priceCheckStatus";

export const runtime = "nodejs";

export const GET = handle(async (req: NextRequest) => {
  requireInternalKey(req);
  await connectDB();
  const due = await Product.find({
    status: "active",
    $or: [{ nextCheckAt: { $lte: new Date() } }, { nextCheckAt: { $exists: false } }],
  })
    .limit(200)
    .lean<IProduct[]>();
  const attemptedAt = new Date();
  await Promise.all(due.map((product) => markProductCheckStarted(product, attemptedAt)));
  const sources = await ProductSource.find({ productId: { $in: due.map((p) => p._id) } }).lean<
    IProductSource[]
  >();
  const items = due.map((p) => ({
    productId: String(p._id),
    name: p.name,
    userId: String(p.userId),
    targetPrice: p.targetPrice,
    currentPrice: p.currentPrice ?? null,
    checkFrequencyHours: p.checkFrequencyHours,
    sources: sources
      .filter((s) => String(s.productId) === String(p._id))
      .map((s) => ({ sourceId: String(s._id), store: s.store, url: s.url })),
  }));
  return ok({ count: items.length, products: items });
});
