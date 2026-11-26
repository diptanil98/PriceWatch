"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Pause, Pencil, Play, RefreshCw, Trash2 } from "lucide-react";
import { PriceChart } from "@/components/charts/PriceChart";
import { AlertSettingsCard } from "@/components/product/AlertSettingsCard";
import { AlertTimeline } from "@/components/product/AlertTimeline";
import { ComparisonTable } from "@/components/product/ComparisonTable";
import { DealAnalyzerCard } from "@/components/product/DealAnalyzerCard";
import { EditProductModal } from "@/components/product/EditProductModal";
import { statusChip } from "@/components/product/helpers";
import { ProductImage } from "@/components/product/ProductImage";
import { SimulatePanel } from "@/components/product/SimulatePanel";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, ErrorState, Skeleton } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { ClientApiError } from "@/lib/client/api";
import { useCheckProductNow, useDeleteProduct, useProduct, useToggleProduct } from "@/lib/client/hooks";
import { formatINR, timeAgo } from "@/lib/utils/format";

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <Card className="p-4">
      <p className="text-muted text-[11px] font-bold tracking-widest">{label}</p>
      <p className="mt-1.5 text-2xl font-extrabold tracking-tight">{value}</p>
      {sub && <p className="text-muted mt-0.5 text-xs">{sub}</p>}
    </Card>
  );
}

export function ProductDetailView({ id }: { id: string }) {
  const router = useRouter();
  const toast = useToast();
  const { data, isLoading, isError, error, refetch } = useProduct(id);
  const toggle = useToggleProduct();
  const checkNow = useCheckProductNow();
  const del = useDeleteProduct();
  const [editOpen, setEditOpen] = useState(false);
  const [delOpen, setDelOpen] = useState(false);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-40" />
        <Skeleton className="h-44" />
        <Skeleton className="h-80" />
      </div>
    );
  }
  if (isError || !data) {
    const notFound = error instanceof ClientApiError && error.status === 404;
    return (
      <div className="space-y-4">
        <Link href="/dashboard" className="text-muted hover:text-foreground flex items-center gap-1 text-sm">
          <ArrowLeft className="size-4" /> Back to dashboard
        </Link>
        <ErrorState message={notFound ? "This product doesn't exist or was deleted." : "Couldn't load this product."} onRetry={notFound ? undefined : () => void refetch()} />
      </div>
    );
  }

  const { product: p, stats, bestSourceId } = data;
  const chip = statusChip(p);
  const best = p.sources.find((s) => s.id === bestSourceId) ?? p.sources[0];
  const discountVsHigh =
    p.currentPrice !== null && p.highestPrice ? ((p.highestPrice - p.currentPrice) / p.highestPrice) * 100 : 0;
  const targetMet = p.currentPrice !== null && p.currentPrice <= p.targetPrice;

  async function onDelete() {
    try {
      await del.mutateAsync(p.id);
      toast.success("Product deleted");
      router.replace("/dashboard");
    } catch (e) {
      toast.error(e instanceof ClientApiError ? e.message : "Could not delete product");
    }
  }

  return (
    <div className="space-y-5">
      <Link href="/dashboard" className="text-muted hover:text-foreground flex items-center gap-1 text-sm">
        <ArrowLeft className="size-4" aria-hidden /> Tracked products / {p.category}
      </Link>

      <Card className="flex flex-col gap-5 p-5 lg:flex-row lg:items-center">
        <ProductImage src={p.imageUrl} alt={p.name} className="size-28" />
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <Badge tone={chip.tone}>{chip.label}</Badge>
            <Badge tone="neutral">{p.category}</Badge>
            <span className="text-muted text-xs">Checked {timeAgo(p.lastCheckedAt)} · every {p.checkFrequencyHours}h</span>
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight">{p.name}</h1>
        </div>
        <div className="flex flex-col items-start gap-2 lg:items-end">
          <p className="text-muted text-[11px] font-bold tracking-widest">CURRENT BEST PRICE</p>
          <div className="flex items-baseline gap-2">
            <span className="text-4xl font-extrabold tracking-tight">{formatINR(p.currentPrice)}</span>
            {p.highestPrice !== null && p.currentPrice !== null && p.highestPrice > p.currentPrice && (
              <span className="text-muted text-sm line-through">{formatINR(p.highestPrice)}</span>
            )}
          </div>
          <Badge tone={targetMet ? "success" : "warning"}>
            Target {formatINR(p.targetPrice)} {targetMet ? "met" : "not reached"}
          </Badge>
        </div>
      </Card>

      <div className="flex flex-wrap gap-2">
        {best && (
          <a
            href={best.url}
            target="_blank"
            rel="noopener noreferrer"
            className="bg-primary text-primary-fg inline-flex h-10 items-center gap-2 rounded-lg px-4 text-sm font-bold hover:brightness-110"
          >
            Buy on {best.store} {best.currentPrice !== null && `(${formatINR(best.currentPrice)})`} <ArrowUpRight className="size-4" aria-hidden />
          </a>
        )}
        <Button
          variant="secondary"
          loading={checkNow.isPending}
          disabled={p.sources.length === 0}
          onClick={() =>
            checkNow.mutate(p.id, {
              onSuccess: () => {
                toast.success("Price check started for this product");
                window.setTimeout(() => void refetch(), 30_000);
              },
              onError: (e) => toast.error(e.message),
            })
          }
        >
          <RefreshCw className="size-4" aria-hidden /> Check prices now
        </Button>
        <Button
          variant="secondary"
          loading={toggle.isPending}
          onClick={() =>
            toggle.mutate(
              { id: p.id, action: p.status === "active" ? "pause" : "resume" },
              { onSuccess: () => toast.success(p.status === "active" ? "Tracking paused" : "Tracking resumed"), onError: (e) => toast.error(e.message) },
            )
          }
        >
          {p.status === "active" ? <><Pause className="size-4" aria-hidden /> Pause</> : <><Play className="size-4" aria-hidden /> Resume</>}
        </Button>
        <Button variant="secondary" onClick={() => setEditOpen(true)}>
          <Pencil className="size-4" aria-hidden /> Edit
        </Button>
        <Button variant="danger" onClick={() => setDelOpen(true)}>
          <Trash2 className="size-4" aria-hidden /> Delete
        </Button>
      </div>

      <DealAnalyzerCard productId={p.id} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="LOWEST RECORDED" value={formatINR(stats?.lowest ?? p.lowestPrice)} />
        <Stat label="HIGHEST RECORDED" value={formatINR(stats?.highest ?? p.highestPrice)} />
        <Stat label="30-DAY AVERAGE" value={formatINR(stats?.average30d)} sub={stats ? `${stats.discountVsAvgPercent >= 0 ? "-" : "+"}${Math.abs(stats.discountVsAvgPercent).toFixed(1)}% vs average` : undefined} />
        <Stat label="DISCOUNT VS HIGHEST" value={`${discountVsHigh.toFixed(1)}% off`} sub={stats ? `${stats.dropVsPreviousPercent >= 0 ? "Dropped" : "Rose"} ${Math.abs(stats.dropVsPreviousPercent).toFixed(1)}% last move` : undefined} />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
        <div className="space-y-5">
          <PriceChart productId={p.id} />
          <ComparisonTable product={p} bestSourceId={bestSourceId} />
        </div>
        <div className="space-y-5">
          <AlertSettingsCard key={`${p.id}-${p.targetPrice}-${p.alertChannels.join()}`} product={p} />
          <AlertTimeline productId={p.id} />
          <SimulatePanel product={p} />
        </div>
      </div>

      <EditProductModal product={p} open={editOpen} onClose={() => setEditOpen(false)} />
      <Modal
        open={delOpen}
        onClose={() => setDelOpen(false)}
        title="Delete this product?"
        description="This permanently removes the product, its price history and alerts."
        className="w-[min(28rem,calc(100%-1rem))]"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDelOpen(false)}>Cancel</Button>
            <Button variant="danger" loading={del.isPending} onClick={onDelete}>Delete product</Button>
          </div>
        }
      >
        <p className="text-muted p-5 text-sm">&quot;{p.name}&quot; will be deleted. This cannot be undone.</p>
      </Modal>
    </div>
  );
}
