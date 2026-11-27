import type { Types } from "mongoose";
import { ApiError, parseObjectId } from "@/lib/api";
import { Product, type IProduct } from "@/models/Product";
import { ProductSource, type IProductSource } from "@/models/ProductSource";
import { PriceHistory, type IPriceHistory } from "@/models/PriceHistory";
import type { PricePoint, ProductDTO, SourceDTO } from "@/types";

const DAY_MS = 86_400_000;

/**
 * Builds a "best price over time" series: after every observation, the lowest of the
 * latest known price across all sources. Avoids zig-zagging between stores.
 */
export function buildBestSeries(
  history: Pick<IPriceHistory, "price" | "checkedAt" | "sourceId">[],
): PricePoint[] {
  const latest = new Map<string, number>();
  const out: PricePoint[] = [];
  for (const h of history) {
    latest.set(String(h.sourceId), h.price);
    let best = Infinity;
    for (const v of latest.values()) best = Math.min(best, v);
    out.push({ price: best, checkedAt: new Date(h.checkedAt).toISOString() });
  }
  return out;
}

export function downsample<T>(items: T[], max: number): T[] {
  if (items.length <= max) return items;
  const step = items.length / max;
  const out: T[] = [];
  for (let i = 0; i < max - 1; i++) out.push(items[Math.floor(i * step)]);
  out.push(items[items.length - 1]);
  return out;
}

export function dropPercentOf(series: PricePoint[]): number {
  if (series.length === 0) return 0;
  const current = series[series.length - 1].price;
  for (let i = series.length - 2; i >= 0; i--) {
    if (series[i].price !== current) {
      return Math.round(((series[i].price - current) / series[i].price) * 1000) / 10;
    }
  }
  return 0;
}

export async function getOwnedProduct(id: string, userId: Types.ObjectId): Promise<IProduct> {
  const _id = parseObjectId(id);
  const product = await Product.findOne({ _id, userId }).lean<IProduct>();
  if (!product) throw new ApiError(404, "Product not found", "not_found");
  return product;
}

export async function getSeries(productId: Types.ObjectId, since?: Date): Promise<PricePoint[]> {
  // Always load the full history so the "latest per source" state is correct, then trim.
  const history = await PriceHistory.find({ productId })
    .sort({ checkedAt: 1 })
    .select("price checkedAt sourceId")
    .lean<IPriceHistory[]>();
  const series = buildBestSeries(history);
  return since ? series.filter((p) => new Date(p.checkedAt) >= since) : series;
}

export function toSourceDTO(s: IProductSource): SourceDTO {
  return {
    id: String(s._id),
    productId: String(s.productId),
    store: s.store,
    url: s.url,
    currentPrice: s.currentPrice ?? null,
    checkStatus: s.checkStatus ?? (s.currentPrice != null ? "updated" : "pending"),
    lastAttemptAt: s.lastAttemptAt?.toISOString() ?? s.lastCheckedAt?.toISOString() ?? null,
    lastCheckedAt: s.lastCheckedAt ? s.lastCheckedAt.toISOString() : null,
    nextCheckAt: s.nextCheckAt?.toISOString() ?? null,
    lastErrorCode: s.lastErrorCode ?? null,
    lastErrorMessage: s.lastErrorMessage ?? null,
    lastErrorStatus: s.lastErrorStatus ?? null,
  };
}

export function toProductDTO(
  p: IProduct,
  sources: IProductSource[],
  series: PricePoint[],
): ProductDTO {
  return {
    id: String(p._id),
    name: p.name,
    brand: p.brand ?? "",
    model: p.model ?? "",
    variant: p.variant ?? "",
    gtin: p.gtin ?? "",
    mpn: p.mpn ?? "",
    imageUrl: p.imageUrl,
    category: p.category,
    targetPrice: p.targetPrice,
    checkFrequencyHours: p.checkFrequencyHours,
    status: p.status,
    currentPrice: p.currentPrice ?? null,
    lowestPrice: p.lowestPrice ?? null,
    highestPrice: p.highestPrice ?? null,
    lastCheckedAt: p.lastCheckedAt ? p.lastCheckedAt.toISOString() : null,
    nextCheckAt: p.nextCheckAt ? p.nextCheckAt.toISOString() : null,
    alertChannels: p.alertChannels,
    conditions: {
      priceBelow: p.conditions?.priceBelow ?? undefined,
      discountAbove: p.conditions?.discountAbove ?? undefined,
      lowestEver: p.conditions?.lowestEver ?? false,
    },
    lastAlertedPrice: p.lastAlertedPrice ?? null,
    createdAt: p.createdAt.toISOString(),
    sources: sources.map(toSourceDTO),
    dropPercent: dropPercentOf(series),
    sparkline: downsample(series, 30).map((x) => x.price),
  };
}

/** Loads sources + 30-day series for many products in two queries. */
export async function hydrateProducts(products: IProduct[]): Promise<ProductDTO[]> {
  if (products.length === 0) return [];
  const ids = products.map((p) => p._id);
  const [sources, history] = await Promise.all([
    ProductSource.find({ productId: { $in: ids } }).lean<IProductSource[]>(),
    PriceHistory.find({ productId: { $in: ids } })
      .sort({ checkedAt: 1 })
      .select("productId price checkedAt sourceId")
      .lean<IPriceHistory[]>(),
  ]);
  const srcBy = new Map<string, IProductSource[]>();
  for (const s of sources) {
    const k = String(s.productId);
    srcBy.set(k, [...(srcBy.get(k) ?? []), s]);
  }
  const histBy = new Map<string, IPriceHistory[]>();
  for (const h of history) {
    const k = String(h.productId);
    const arr = histBy.get(k);
    if (arr) arr.push(h);
    else histBy.set(k, [h]);
  }
  const since = Date.now() - 30 * DAY_MS;
  return products.map((p) => {
    const series = buildBestSeries(histBy.get(String(p._id)) ?? []).filter(
      (x) => new Date(x.checkedAt).getTime() >= since,
    );
    return toProductDTO(p, srcBy.get(String(p._id)) ?? [], series);
  });
}

/** Re-derives product current/lowest/highest after a source is removed or edited. */
export async function recomputeProductPrices(productId: Types.ObjectId): Promise<void> {
  const [sources, series] = await Promise.all([
    ProductSource.find({ productId }).lean<IProductSource[]>(),
    getSeries(productId),
  ]);
  const prices = sources.map((s) => s.currentPrice).filter((v): v is number => v != null);
  const all = series.map((p) => p.price);
  await Product.updateOne(
    { _id: productId },
    {
      $set: {
        currentPrice: prices.length ? Math.min(...prices) : undefined,
        lowestPrice: all.length ? Math.min(...all) : undefined,
        highestPrice: all.length ? Math.max(...all) : undefined,
      },
    },
  );
}
