"use client";

import { useState, type FormEvent } from "react";
import { ArrowUpRight, Plus, Search, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { ClientApiError } from "@/lib/client/api";
import { useAddSource, useDiscoverSources, useRemoveSource } from "@/lib/client/hooks";
import { formatINR, timeAgo } from "@/lib/utils/format";
import { sanitizeUrl } from "@/lib/utils/url";
import type { ProductDTO } from "@/types";

export function ComparisonTable({ product, bestSourceId }: { product: ProductDTO; bestSourceId: string | null }) {
  const toast = useToast();
  const add = useAddSource(product.id);
  const discover = useDiscoverSources();
  const remove = useRemoveSource(product.id);
  const [url, setUrl] = useState("");
  const [err, setErr] = useState<string | null>(null);

  const best = product.sources.find((s) => s.id === bestSourceId)?.currentPrice ?? null;

  async function onDiscover() {
    try {
      const result = await discover.mutateAsync(product.id);
      if (result.added > 0) {
        toast.success(`Found ${result.added} additional store listing${result.added === 1 ? "" : "s"}. Their prices will update after the next scheduled check.`);
      } else if (result.stores.length > 0) {
        toast.info("Matching store listings are already tracked. Their prices will be checked from the store pages.");
      } else {
        toast.info("No matching product pages were found on supported marketplaces this time. You can add a store URL manually.");
      }
    } catch (error) {
      toast.error(error instanceof ClientApiError ? error.message : "Could not search other stores");
    }
  }

  async function onAdd(e: FormEvent) {
    e.preventDefault();
    if (!sanitizeUrl(url)) {
      setErr("Enter a valid http(s) URL");
      return;
    }
    setErr(null);
    try {
      await add.mutateAsync(url);
      setUrl("");
      toast.success("Store added");
    } catch (error) {
      setErr(error instanceof ClientApiError ? error.message : "Could not add store");
    }
  }

  return (
    <Card className="p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Cross-Marketplace Price Comparison</h2>
          <p className="text-muted text-xs">Latest price per tracked store</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone="neutral">{product.sources.length} stores</Badge>
          <Button type="button" variant="secondary" loading={discover.isPending} onClick={() => void onDiscover()}>
            <Search className="size-4" aria-hidden /> Find stores
          </Button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead>
            <tr className="text-muted border-border border-b text-[11px] tracking-wider">
              <th scope="col" className="py-2 font-bold">STORE</th>
              <th scope="col" className="py-2 font-bold">CURRENT PRICE</th>
              <th scope="col" className="py-2 font-bold">DIFF VS BEST</th>
              <th scope="col" className="py-2 font-bold">LAST CHECKED</th>
              <th scope="col" className="py-2 text-right font-bold">ACTION</th>
            </tr>
          </thead>
          <tbody>
            {product.sources.map((s) => {
              const isBest = s.id === bestSourceId && s.currentPrice !== null;
              const diff = s.currentPrice !== null && best !== null ? s.currentPrice - best : null;
              return (
                <tr key={s.id} className={isBest ? "bg-success-soft/40" : ""}>
                  <th scope="row" className="py-3 pl-2 font-semibold">{s.store}</th>
                  <td className="py-3">
                    <span className={s.currentPrice === null ? "text-muted" : "font-bold"}>
                      {s.currentPrice === null ? "Price pending check" : formatINR(s.currentPrice)}
                    </span>{" "}
                    {isBest && <Badge tone="success">BEST PRICE</Badge>}
                  </td>
                  <td className="text-muted py-3">
                    {diff === null ? "n/a" : diff === 0 ? "-" : `+${formatINR(diff)} (+${((diff / (best ?? 1)) * 100).toFixed(1)}%)`}
                  </td>
                  <td className="text-muted py-3">{timeAgo(s.lastCheckedAt)}</td>
                  <td className="py-3 text-right">
                    <div className="flex justify-end gap-1">
                      <a
                        href={s.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold ${isBest ? "bg-primary text-primary-fg" : "bg-surface-2 border-border border"}`}
                      >
                        Go to store <ArrowUpRight className="size-3" aria-hidden />
                      </a>
                      {product.sources.length > 1 && (
                        <button
                          aria-label={`Remove ${s.store} source`}
                          onClick={() =>
                            remove.mutate(s.id, {
                              onSuccess: () => toast.success("Store removed"),
                              onError: (e) => toast.error(e.message),
                            })
                          }
                          className="text-muted hover:text-danger rounded-md p-2"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <form onSubmit={onAdd} className="mt-4 flex flex-wrap items-start gap-2" noValidate>
        <div className="min-w-[240px] flex-1">
          <Input aria-label="Add another store URL" placeholder="Add a store URL manually..." value={url} onChange={(e) => setUrl(e.target.value)} error={err ?? undefined} />
        </div>
        <Button type="submit" variant="secondary" loading={add.isPending}>
          <Plus className="size-4" aria-hidden /> Add store manually
        </Button>
      </form>
    </Card>
  );
}
