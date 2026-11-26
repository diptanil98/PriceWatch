import type { NextRequest } from "next/server";
import { handle, ok, type RouteContext } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { discoverMarketplaceSources } from "@/lib/services/marketplaceDiscovery";
import { getOwnedProduct } from "@/lib/services/productService";
import { rateLimit } from "@/lib/utils/rateLimit";

export const runtime = "nodejs";

export const POST = handle(async (_req: NextRequest, ctx: RouteContext<{ id: string }>) => {
  const user = await requireUser();
  rateLimit(_req, `marketplace-discovery:${user._id}`, 5, 10 * 60_000);
  await connectDB();
  const { id } = await ctx.params;
  const product = await getOwnedProduct(id, user._id);
  return ok(await discoverMarketplaceSources(product));
});
