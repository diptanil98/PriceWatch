import type { NextRequest } from "next/server";
import { ApiError, handle, ok, readJson, type RouteContext } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { getOwnedProduct, toSourceDTO } from "@/lib/services/productService";
import { getMarketplaceForUrl } from "@/lib/utils/marketplaces";
import { addSourceSchema } from "@/lib/validators/product";
import { Product } from "@/models/Product";
import { ProductSource } from "@/models/ProductSource";

export const runtime = "nodejs";

export const POST = handle(async (req: NextRequest, ctx: RouteContext<{ id: string }>) => {
  const user = await requireUser();
  const { url } = addSourceSchema.parse(await readJson(req));
  await connectDB();
  const { id } = await ctx.params;
  const product = await getOwnedProduct(id, user._id);
  const marketplace = getMarketplaceForUrl(url);
  if (!marketplace) throw new ApiError(400, "Use a URL from one of the supported marketplaces", "unsupported_marketplace");
  if (await ProductSource.exists({ productId: product._id, url })) {
    throw new ApiError(409, "This URL is already tracked", "duplicate");
  }
  const source = await ProductSource.create({ productId: product._id, url, store: marketplace.name });
  // make the product due immediately so the new source is picked up
  await Product.updateOne({ _id: product._id }, { $set: { nextCheckAt: new Date() } });
  return ok(toSourceDTO(source.toObject()), 201);
});
