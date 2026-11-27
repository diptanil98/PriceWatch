import type { NextRequest } from "next/server";
import { handle, ok, parseObjectId, readJson } from "@/lib/api";
import { requireInternalKey } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { processPriceUpdate } from "@/lib/services/priceUpdate";
import { recordSourceCheckFailure } from "@/lib/services/priceCheckStatus";
import { priceCheckFailureSchema, priceUpdateSchema } from "@/lib/validators/settings";

export const runtime = "nodejs";

export const POST = handle(async (req: NextRequest) => {
  requireInternalKey(req);
  const input = priceUpdateSchema.parse(await readJson(req));
  await connectDB();
  const result = await processPriceUpdate({
    productId: parseObjectId(input.productId),
    sourceId: parseObjectId(input.sourceId),
    price: input.price,
  });
  return ok(result);
});

export const PATCH = handle(async (req: NextRequest) => {
  requireInternalKey(req);
  const input = priceCheckFailureSchema.parse(await readJson(req));
  await connectDB();
  await recordSourceCheckFailure({
    productId: parseObjectId(input.productId),
    sourceId: parseObjectId(input.sourceId),
    errorCode: input.errorCode,
    errorMessage: input.errorMessage,
    errorStatus: input.errorStatus,
  });
  return ok({ status: "failed", sourceId: input.sourceId });
});
