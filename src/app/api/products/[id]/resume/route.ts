import type { NextRequest } from "next/server";
import { handle, ok, type RouteContext } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { getOwnedProduct } from "@/lib/services/productService";
import { Product } from "@/models/Product";

export const runtime = "nodejs";

export const POST = handle(async (_req: NextRequest, ctx: RouteContext<{ id: string }>) => {
  const user = await requireUser();
  await connectDB();
  const { id } = await ctx.params;
  const product = await getOwnedProduct(id, user._id);
  await Product.updateOne(
    { _id: product._id },
    { $set: { status: "active", nextCheckAt: new Date() } },
  );
  return ok({ status: "active" });
});
