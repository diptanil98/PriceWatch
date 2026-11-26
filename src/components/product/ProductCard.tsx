import Link from "next/link";
import { ArrowUpRight, Clock, Target, TrendingDown, TrendingUp } from "lucide-react";
import { Sparkline } from "@/components/charts/Sparkline";
import { bestSource, statusChip } from "@/components/product/helpers";
import { ProductImage } from "@/components/product/ProductImage";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { cn } from "@/lib/utils/cn";
import { formatINR, timeAgo } from "@/lib/utils/format";
import type { ProductDTO } from "@/types";

function TargetProgress({ p }: { p: ProductDTO }) {
  if (p.currentPrice === null) {
    return <p className="text-muted text-xs">Waiting for first price check…</p>;
  }
  const met = p.currentPrice <= p.targetPrice;
  const pct = Math.min(100, Math.round((p.targetPrice / p.currentPrice) * 100));
  const gap = p.currentPrice - p.targetPrice;
  const gapPct = (gap / p.currentPrice) * 100;
  return (
    <div className="bg-surface-2 rounded-lg p-3">
      <div className="mb-2 flex items-center justify-between text-xs">
        <span className="text-muted flex items-center gap-1.5">
          <Target className="size-3.5" aria-hidden /> Target: {formatINR(p.targetPrice)}
        </span>
        <span className={cn("font-semibold", met ? "text-success" : "text-warning")}>
          {met ? `Target met! (${formatINR(-gap)} below)` : `Need ${formatINR(gap)} drop (${gapPct.toFixed(1)}%)`}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label="Progress to target price"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        className="bg-surface-3 h-1.5 overflow-hidden rounded-full"
      >
        <div className={cn("h-full rounded-full", met ? "bg-success" : "bg-warning")} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function ProductCard({ product: p, layout = "grid" }: { product: ProductDTO; layout?: "grid" | "list" }) {
  const chip = statusChip(p);
  const src = bestSource(p);
  const old = p.highestPrice !== null && p.currentPrice !== null && p.highestPrice > p.currentPrice ? p.highestPrice : null;
  const falling = p.dropPercent > 0;
  const rising = p.dropPercent < 0;

  return (
    <Card className={cn("hover:border-primary/50 flex gap-4 p-4 transition", layout === "grid" ? "flex-col" : "flex-col md:flex-row md:items-center")}>
      <div className={cn("flex items-start gap-3", layout === "list" && "md:w-[34%]")}>
        <ProductImage src={p.imageUrl} alt={p.name} className="size-16" />
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="text-muted truncate text-[11px] font-semibold tracking-wide">
              {src?.store ?? "—"} · {p.category}
            </span>
            <Badge tone={chip.tone}>{chip.label}</Badge>
          </div>
          <Link
            href={`/products/${p.id}`}
            className="hover:text-primary line-clamp-2 text-sm font-bold"
          >
            {p.name}
          </Link>
        </div>
      </div>

      <div className={cn(layout === "list" && "md:w-[20%]")}>
        <div className="flex flex-wrap items-baseline gap-2">
          <span className="text-2xl font-extrabold tracking-tight">{formatINR(p.currentPrice)}</span>
          {old && <span className="text-muted text-xs line-through">{formatINR(old)}</span>}
          {p.dropPercent !== 0 && (
            <Badge tone={falling ? "success" : "danger"}>
              {falling ? <TrendingDown className="size-3" aria-hidden /> : <TrendingUp className="size-3" aria-hidden />}
              {falling ? "-" : "+"}
              {Math.abs(p.dropPercent).toFixed(1)}%
            </Badge>
          )}
        </div>
      </div>

      <div className={cn("space-y-3", layout === "list" ? "md:flex-1" : "")}>
        <TargetProgress p={p} />
        <div>
          <div className="text-muted mb-1 flex justify-between text-[11px]">
            <span>30-Day Trend</span>
            <span className={cn(falling && "text-success", rising && "text-danger")}>
              {falling ? "Trending down" : rising ? "Trending up" : "Flat baseline"}
            </span>
          </div>
          <Sparkline data={p.sparkline} />
        </div>
      </div>

      <div className={cn("flex items-center justify-between gap-2", layout === "list" && "md:w-[22%] md:flex-col md:items-end")}>
        <span className="text-muted flex items-center gap-1 text-xs">
          <Clock className="size-3.5" aria-hidden /> {timeAgo(p.lastCheckedAt)}
        </span>
        <div className="relative z-10 flex gap-2">
          <Link
            href={`/products/${p.id}`}
            className="bg-surface-2 border-border hover:bg-surface-3 rounded-lg border px-3 py-1.5 text-xs font-semibold"
          >
            Analysis
          </Link>
          {src && (
            <a
              href={src.url}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-primary text-primary-fg inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold hover:brightness-110"
            >
              {src.store} <ArrowUpRight className="size-3" aria-hidden />
            </a>
          )}
        </div>
      </div>
    </Card>
  );
}
