import type { NextRequest } from "next/server";
import type { QueryFilter } from "mongoose";
import { ApiError, handle, ok, readJson } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { hydrateProducts } from "@/lib/services/productService";
import { getMarketplaceForUrl } from "@/lib/utils/marketplaces";
import { createProductSchema, listProductsQuerySchema } from "@/lib/validators/product";
import { Product, type IProduct } from "@/models/Product";
import { ProductSource } from "@/models/ProductSource";
import type { Paginated, ProductDTO } from "@/types";

export const runtime = "nodejs";

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export const GET = handle(async (req: NextRequest) => {
  const user = await requireUser();
  const query = listProductsQuerySchema.parse(Object.fromEntries(req.nextUrl.searchParams));
  await connectDB();

  const filter: QueryFilter<IProduct> = { userId: user._id };
  if (query.status) filter.status = query.status;
  if (query.q) filter.name = { $regex: escapeRegex(query.q), $options: "i" };
  if (query.store) {
    const productIds = await ProductSource.find({ store: query.store }).distinct("productId");
    // restrict to the user's own products below via userId in filter
    filter._id = { $in: productIds };
  }

  const products = await Product.find(filter).sort({ createdAt: -1 }).lean<IProduct[]>();
  const dtos = await hydrateProducts(products);

  const gap = (p: ProductDTO): number =>
    p.currentPrice === null ? Number.MAX_SAFE_INTEGER : Math.abs(p.currentPrice - p.targetPrice);
  if (query.sort === "drop") dtos.sort((a, b) => b.dropPercent - a.dropPercent);
  else if (query.sort === "target") dtos.sort((a, b) => gap(a) - gap(b));
  else if (query.sort === "name") dtos.sort((a, b) => a.name.localeCompare(b.name));

  const total = dtos.length;
  const start = (query.page - 1) * query.pageSize;
  const body: Paginated<ProductDTO> = {
    items: dtos.slice(start, start + query.pageSize),
    page: query.page,
    pageSize: query.pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
  };
  return ok(body);
});

export const POST = handle(async (req: NextRequest) => {
  const user = await requireUser();
  const input = createProductSchema.parse(await readJson(req));
  const sourceMarketplaces = input.urls.map((url) => getMarketplaceForUrl(url));
  if (sourceMarketplaces.some((marketplace) => marketplace === null)) {
    throw new ApiError(400, "Use a URL from one of the supported marketplaces", "unsupported_marketplace");
  }
  await connectDB();

  const product = await Product.create({
    userId: user._id,
    name: input.name,
    brand: input.brand,
    model: input.model,
    variant: input.variant,
    gtin: input.gtin,
    mpn: input.mpn,
    imageUrl: input.imageUrl,
    category: input.category,
    targetPrice: input.targetPrice,
    checkFrequencyHours: input.checkFrequencyHours,
    alertChannels: input.alertChannels,
    conditions: input.conditions,
    status: "active",
    nextCheckAt: new Date(),
  });

  const uniqueUrls = [...new Set(input.urls)];
  await ProductSource.insertMany(
    uniqueUrls.map((url) => ({
      productId: product._id,
      url,
      store: getMarketplaceForUrl(url)?.name ?? "Other",
    })),
  );

  const [dto] = await hydrateProducts([product.toObject() as IProduct]);
  return ok(dto, 201);
});
