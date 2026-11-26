import type { ProductDTO } from "@/types";

export type Chip = { label: string; tone: "success" | "warning" | "danger" | "neutral" | "primary" };

/** Lightweight client-side status chip derived from the product DTO. */
export function statusChip(p: ProductDTO): Chip {
  if (p.status === "paused") return { label: "Paused", tone: "neutral" };
  if (p.currentPrice === null) return { label: "Tracking", tone: "primary" };
  if (p.currentPrice <= p.targetPrice) return { label: "Good Deal", tone: "success" };
  if (p.dropPercent < 0) return { label: "Price Hike", tone: "danger" };
  return { label: "Wait", tone: "warning" };
}

export function bestSource(p: ProductDTO) {
  const priced = p.sources.filter((s) => s.currentPrice !== null);
  if (priced.length === 0) return p.sources[0] ?? null;
  return priced.reduce((a, b) => ((a.currentPrice ?? 0) <= (b.currentPrice ?? 0) ? a : b));
}
