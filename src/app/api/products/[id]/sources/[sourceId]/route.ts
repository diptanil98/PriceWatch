import type { NextRequest } from "next/server";
import { ApiError, handle, ok, parseObjectId, type RouteContext } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { getOwnedProduct, recomputeProductPrices } from "@/lib/services/productService";
import { PriceHistory } from "@/models/PriceHistory";
import { ProductSource } from "@/models/ProductSource";

export const runtime = "nodejs";

export const DELETE = handle(
  async (_req: NextRequest, ctx: RouteContext<{ id: string; sourceId: string }>) => {
    const user = await requireUser();
    await connectDB();
    const { id, sourceId } = await ctx.params;
    const product = await getOwnedProduct(id, user._id);
    const sid = parseObjectId(sourceId);
    const count = await ProductSource.countDocuments({ productId: product._id });
    if (count <= 1) {
      throw new ApiError(400, "A product needs at least one store URL", "last_source");
    }
    const res = await ProductSource.deleteOne({ _id: sid, productId: product._id });
    if (res.deletedCount === 0) throw new ApiError(404, "Source not found", "not_found");
    await PriceHistory.deleteMany({ productId: product._id, sourceId: sid });
    await recomputeProductPrices(product._id);
    return ok({ success: true });
  },
);
