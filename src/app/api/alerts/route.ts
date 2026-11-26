import type { NextRequest } from "next/server";
import type { QueryFilter } from "mongoose";
import { handle, ok, parseObjectId } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { alertsQuerySchema } from "@/lib/validators/product";
import { Alert, type IAlert } from "@/models/Alert";
import { Product, type IProduct } from "@/models/Product";
import type { AlertDTO, Paginated } from "@/types";

export const runtime = "nodejs";

export const GET = handle(async (req: NextRequest) => {
  const user = await requireUser();
  const q = alertsQuerySchema.parse(Object.fromEntries(req.nextUrl.searchParams));
  await connectDB();

  const filter: QueryFilter<IAlert> = { userId: user._id };
  if (q.channel) filter.channel = q.channel;
  if (q.productId) filter.productId = parseObjectId(q.productId);
  if (q.from || q.to) {
    filter.sentAt = {
      ...(q.from ? { $gte: q.from } : {}),
      ...(q.to ? { $lte: q.to } : {}),
    };
  }

  const [total, alerts] = await Promise.all([
    Alert.countDocuments(filter),
    Alert.find(filter)
      .sort({ sentAt: -1 })
      .skip((q.page - 1) * q.pageSize)
      .limit(q.pageSize)
      .lean<IAlert[]>(),
  ]);
  const products = await Product.find({
    _id: { $in: alerts.map((a) => a.productId) },
    userId: user._id,
  })
    .select("name imageUrl")
    .lean<IProduct[]>();
  const byId = new Map(products.map((p) => [String(p._id), p]));

  const items: AlertDTO[] = alerts.map((a) => ({
    id: String(a._id),
    productId: String(a.productId),
    productName: byId.get(String(a.productId))?.name ?? "Deleted product",
    productImageUrl: byId.get(String(a.productId))?.imageUrl ?? "",
    oldPrice: a.oldPrice,
    newPrice: a.newPrice,
    savings: a.savings,
    dropPercent: a.dropPercent,
    channel: a.channel,
    message: a.message,
    sentAt: a.sentAt.toISOString(),
  }));
  const body: Paginated<AlertDTO> = {
    items,
    page: q.page,
    pageSize: q.pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / q.pageSize)),
  };
  return ok(body);
});
