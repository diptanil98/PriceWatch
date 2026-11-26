import type { NextRequest } from "next/server";
import { handle, ok, type RouteContext } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { downsample, getOwnedProduct, getSeries } from "@/lib/services/productService";
import { historyQuerySchema } from "@/lib/validators/product";

export const runtime = "nodejs";

const RANGE_DAYS = { "7d": 7, "30d": 30, "90d": 90 } as const;

export const GET = handle(async (req: NextRequest, ctx: RouteContext<{ id: string }>) => {
  const user = await requireUser();
  const { range } = historyQuerySchema.parse(Object.fromEntries(req.nextUrl.searchParams));
  await connectDB();
  const { id } = await ctx.params;
  const product = await getOwnedProduct(id, user._id);
  const since = range === "all" ? undefined : new Date(Date.now() - RANGE_DAYS[range] * 86_400_000);
  const series = await getSeries(product._id, since);
  return ok({ range, targetPrice: product.targetPrice, points: downsample(series, 240) });
});
