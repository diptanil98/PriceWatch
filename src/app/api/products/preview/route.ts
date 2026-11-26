import { z } from "zod";
import { handle, ok, readJson } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { resolveAmazonProductFingerprint } from "@/lib/services/marketplaceDiscovery";
import { getMarketplaceForUrl } from "@/lib/utils/marketplaces";
import { urlSchema } from "@/lib/validators/product";

export const runtime = "nodejs";

const previewSchema = z.object({ url: urlSchema });

export const POST = handle(async (req) => {
  await requireUser();
  const { url } = previewSchema.parse(await readJson(req));
  const marketplace = getMarketplaceForUrl(url);

  if (marketplace?.id !== "amazon-india") {
    return ok({ name: null, brand: "", model: "", variant: "", gtin: "", mpn: "" });
  }

  return ok(await resolveAmazonProductFingerprint(url));
});
