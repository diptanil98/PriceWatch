"use client";

import { useState } from "react";
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, EmptyState, ErrorState, Skeleton } from "@/components/ui/Card";
import { useHistory } from "@/lib/client/hooks";
import { cn } from "@/lib/utils/cn";
import { formatDate, formatINR } from "@/lib/utils/format";

const RANGES = [
  { value: "7d", label: "7D" },
  { value: "30d", label: "30D" },
  { value: "90d", label: "90D" },
  { value: "all", label: "All" },
] as const;

interface TipProps {
  active?: boolean;
  payload?: { payload: { price: number; checkedAt: string } }[];
}

function ChartTooltip({ active, payload }: TipProps) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="bg-surface border-border rounded-lg border px-3 py-2 text-xs shadow-xl">
      <p className="text-muted">{formatDate(p.checkedAt)}</p>
      <p className="text-base font-bold">{formatINR(p.price)}</p>
    </div>
  );
}

export function PriceChart({ productId }: { productId: string }) {
  const [range, setRange] = useState<(typeof RANGES)[number]["value"]>("30d");
  const { data, isLoading, isError, refetch } = useHistory(productId, range);

  return (
    <Card className="p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Price Volatility &amp; History</h2>
          <p className="text-muted text-xs">Best price across all tracked stores</p>
        </div>
        <div role="group" aria-label="Chart range" className="bg-surface-2 border-border flex rounded-lg border p-0.5">
          {RANGES.map((r) => (
            <button
              key={r.value}
              onClick={() => setRange(r.value)}
              aria-pressed={range === r.value}
              className={cn(
                "rounded-md px-3 py-1 text-xs font-semibold",
                range === r.value ? "bg-primary text-primary-fg" : "text-muted hover:text-foreground",
              )}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <Skeleton className="h-72" />
      ) : isError ? (
        <ErrorState message="Couldn't load price history." onRetry={() => void refetch()} />
      ) : !data || data.points.length === 0 ? (
        <EmptyState title="No price history yet" description="History appears after the first price check for this product." />
      ) : (
        <>
          <div className="h-72 w-full" role="img" aria-label={`Price history chart for the last ${range}`}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.points} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id="priceFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="checkedAt"
                  tickFormatter={(v: string) => formatDate(v).slice(0, 6)}
                  stroke="var(--muted)"
                  fontSize={11}
                  tickLine={false}
                  minTickGap={40}
                />
                <YAxis
                  domain={["auto", "auto"]}
                  tickFormatter={(v: number) => formatINR(v)}
                  stroke="var(--muted)"
                  fontSize={11}
                  tickLine={false}
                  width={72}
                />
                <Tooltip content={<ChartTooltip />} />
                <ReferenceLine
                  y={data.targetPrice}
                  stroke="var(--success)"
                  strokeDasharray="6 4"
                  label={{ value: `Target ${formatINR(data.targetPrice)}`, fill: "var(--success)", fontSize: 11, position: "insideTopRight" }}
                />
                <Area type="monotone" dataKey="price" stroke="var(--primary)" strokeWidth={2.5} fill="url(#priceFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <p className="text-muted mt-3 flex items-center gap-4 text-xs">
            <span className="flex items-center gap-1.5"><span className="bg-primary h-0.5 w-5" aria-hidden /> Tracked price</span>
            <span className="flex items-center gap-1.5"><span className="border-success h-0 w-5 border-t-2 border-dashed" aria-hidden /> Alert target</span>
            <span>{data.points.length} data points</span>
          </p>
        </>
      )}
    </Card>
  );
}
