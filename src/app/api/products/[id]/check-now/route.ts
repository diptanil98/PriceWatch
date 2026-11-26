import type { NextRequest } from "next/server";
import { ApiError, handle, ok, type RouteContext } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { getOwnedProduct } from "@/lib/services/productService";
import { rateLimit } from "@/lib/utils/rateLimit";
import { ProductSource } from "@/models/ProductSource";

export const runtime = "nodejs";

export const POST = handle(async (req: NextRequest, ctx: RouteContext<{ id: string }>) => {
  const user = await requireUser();
  rateLimit(req, `product-check-now:${user._id}`, 3, 60_000);

  const { id } = await ctx.params;
  const product = await getOwnedProduct(id, user._id);
  if (!(await ProductSource.exists({ productId: product._id }))) {
    throw new ApiError(400, "Add a store link before checking this product.", "no_product_sources");
  }

  const webhookUrl = process.env.N8N_PRICE_CHECK_WEBHOOK_URL;
  const webhookSecret = process.env.N8N_PRICE_CHECK_WEBHOOK_SECRET;
  if (!webhookUrl || !webhookSecret) {
    throw new ApiError(
      503,
      "On-demand price checks are not configured. Set the n8n webhook URL and secret on the server.",
      "price_check_not_configured",
    );
  }

  let response: Response;
  try {
    response = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-pricewatch-webhook-secret": webhookSecret,
      },
      body: JSON.stringify({ productId: String(product._id) }),
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
  } catch {
    throw new ApiError(502, "Could not reach the price-check workflow. Please try again later.", "price_check_unavailable");
  }

  if (!response.ok) {
    throw new ApiError(502, "The price-check workflow rejected the request. Check its webhook configuration.", "price_check_rejected");
  }

  return ok({ status: "started", productId: String(product._id) }, 202);
});
