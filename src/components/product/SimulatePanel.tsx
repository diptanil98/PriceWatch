"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { FlaskConical } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";
import { api, ClientApiError } from "@/lib/client/api";
import { formatINR } from "@/lib/utils/format";
import type { DealAnalysis, ProductDTO } from "@/types";

interface SimResult {
  simulatedPrice: number;
  alertTriggered: boolean;
  reasons: string[];
  analysis: DealAnalysis | null;
}

/** Development-only helper that calls POST /api/dev/simulate-price. */
export function SimulatePanel({ product }: { product: ProductDTO }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [pct, setPct] = useState("-10");
  const [sourceId, setSourceId] = useState(product.sources[0]?.id ?? "");
  const [busy, setBusy] = useState(false);

  if (process.env.NODE_ENV === "production") return null;

  async function run(json: Record<string, unknown>) {
    setBusy(true);
    try {
      const res = await api<SimResult>("/api/dev/simulate-price", {
        method: "POST",
        json: { productId: product.id, sourceId: sourceId || undefined, ...json },
      });
      await qc.invalidateQueries();
      toast[res.alertTriggered ? "success" : "info"](
        res.alertTriggered
          ? `Price ${formatINR(res.simulatedPrice)} triggered an alert (${res.reasons.join(", ")})`
          : `Price set to ${formatINR(res.simulatedPrice)}. No alert triggered.`,
      );
    } catch (e) {
      toast.error(e instanceof ClientApiError ? e.message : "Simulation failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="border-warning/40 border-dashed p-5">
      <h2 className="mb-1 flex items-center gap-2 text-sm font-bold">
        <FlaskConical className="text-warning size-4" aria-hidden /> Dev tools: simulate a price
      </h2>
      <p className="text-muted mb-3 text-xs">Only visible in development. Mimics what n8n will send.</p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-xs">
          <span className="text-muted mb-1 block font-semibold">Store</span>
          <select value={sourceId} onChange={(e) => setSourceId(e.target.value)} className="bg-surface-2 border-border h-9 rounded-lg border px-2 text-sm">
            {product.sources.map((s) => <option key={s.id} value={s.id}>{s.store}</option>)}
          </select>
        </label>
        <label className="text-xs">
          <span className="text-muted mb-1 block font-semibold">Change %</span>
          <input type="number" value={pct} onChange={(e) => setPct(e.target.value)} className="bg-surface-2 border-border h-9 w-24 rounded-lg border px-2 text-sm" />
        </label>
        <Button size="sm" className="h-9" loading={busy} onClick={() => run({ changePercent: Number(pct) })}>Apply</Button>
        <Button size="sm" variant="secondary" className="h-9" loading={busy} onClick={() => run({ price: Math.max(1, product.targetPrice - 500) })}>
          Drop below target
        </Button>
      </div>
    </Card>
  );
}
