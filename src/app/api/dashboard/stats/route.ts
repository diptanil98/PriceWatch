import { handle, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Alert } from "@/models/Alert";
import { Product, type IProduct } from "@/models/Product";
import { ProductSource } from "@/models/ProductSource";
import { STORES, type DashboardStats } from "@/types";

export const runtime = "nodejs";

export const GET = handle(async () => {
  const user = await requireUser();
  await connectDB();
  const products = await Product.find({ userId: user._id }).lean<IProduct[]>();
  const weekAgo = new Date(Date.now() - 7 * 86_400_000);
  const weekly = await Alert.distinct("productId", { userId: user._id, sentAt: { $gte: weekAgo } });
  const sources = await ProductSource.find({ productId: { $in: products.map((p) => p._id) } })
    .select("store")
    .lean();

  const active = products.filter((p) => p.status === "active");
  const activeAlerts = active.reduce(
    (n, p) =>
      n +
      1 +
      (p.conditions?.priceBelow != null ? 1 : 0) +
      (p.conditions?.discountAbove != null ? 1 : 0) +
      (p.conditions?.lowestEver ? 1 : 0),
    0,
  );
  const savings = products.reduce(
    (sum, p) =>
      p.currentPrice != null && p.highestPrice != null
        ? sum + Math.max(0, p.highestPrice - p.currentPrice)
        : sum,
    0,
  );
  const checked = products.map((p) => p.lastCheckedAt?.getTime()).filter((t): t is number => !!t);
  const next = active.map((p) => p.nextCheckAt?.getTime()).filter((t): t is number => !!t);

  const storeCounts = new Map<string, number>();
  for (const source of sources) storeCounts.set(source.store, (storeCounts.get(source.store) ?? 0) + 1);
  const storeOrder = new Map<string, number>(STORES.map((store, index) => [store, index]));
  const storeStats = [...storeCounts.entries()]
    .map(([store, count]) => ({ store, count }))
    .sort((a, b) => (storeOrder.get(a.store) ?? Number.MAX_SAFE_INTEGER) - (storeOrder.get(b.store) ?? Number.MAX_SAFE_INTEGER) || a.store.localeCompare(b.store));

  const stats: DashboardStats = {
    productsTracked: products.length,
    activeProducts: active.length,
    pausedProducts: products.length - active.length,
    activeAlerts,
    totalPotentialSavings: savings,
    dealsThisWeek: weekly.length,
    lastCheckedAt: checked.length ? new Date(Math.max(...checked)).toISOString() : null,
    nextCheckAt: next.length ? new Date(Math.min(...next)).toISOString() : null,
    stores: storeStats,
  };
  return ok(stats);
});
