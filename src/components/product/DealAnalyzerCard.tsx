"use client";

import { AlertTriangle, CheckCircle2, Clock, Info, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Card, ErrorState, Skeleton } from "@/components/ui/Card";
import { useAnalysis } from "@/lib/client/hooks";
import { cn } from "@/lib/utils/cn";
import type { Confidence, Verdict } from "@/types";

const VERDICT_STYLE: Record<Verdict, { tone: "success" | "warning" | "danger"; icon: typeof CheckCircle2; headline: string }> = {
  "Good Deal": { tone: "success", icon: CheckCircle2, headline: "GOOD DEAL — BUY NOW" },
  Wait: { tone: "warning", icon: Clock, headline: "WAIT — NO STRONG SIGNAL" },
  Overpriced: { tone: "danger", icon: AlertTriangle, headline: "OVERPRICED — HOLD OFF" },
};
const CONFIDENCE_LEVEL: Record<Confidence, number> = { low: 1, medium: 2, high: 3 };

export function DealAnalyzerCard({ productId }: { productId: string }) {
  const { data, isLoading, isError, refetch } = useAnalysis(productId);

  if (isLoading) return <Skeleton className="h-44" />;
  if (isError || !data) {
    return (
      <ErrorState
        message="No analysis yet. The AI Deal Analyzer needs at least one recorded price."
        onRetry={() => void refetch()}
      />
    );
  }
  const style = VERDICT_STYLE[data.verdict];
  const Icon = style.icon;
  const level = CONFIDENCE_LEVEL[data.confidence];

  return (
    <Card className={cn("border-t-2 p-5", style.tone === "success" && "border-t-success", style.tone === "warning" && "border-t-warning", style.tone === "danger" && "border-t-danger")}>
      <div className="flex flex-wrap items-center gap-3">
        <Badge tone={style.tone} className="px-2.5 py-1 text-xs">
          <Icon className="size-4" aria-hidden /> {style.headline}
        </Badge>
        <Badge tone="primary"><Sparkles className="size-3" aria-hidden /> AI DEAL ANALYZER</Badge>
      </div>
      <div className="mt-4 grid gap-5 md:grid-cols-[1fr_220px]">
        <div>
          <p className="text-sm leading-relaxed">{data.explanation}</p>
          <p className="text-muted mt-3 flex items-start gap-1.5 text-xs">
            <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden /> {data.disclaimer}
          </p>
        </div>
        <div className="bg-surface-2 rounded-lg p-3">
          <p className="text-muted text-[11px] font-bold tracking-widest">CONFIDENCE</p>
          <div className="mt-2 flex gap-1" aria-hidden>
            {[1, 2, 3].map((i) => (
              <span key={i} className={cn("h-1.5 flex-1 rounded-full", i <= level ? "bg-success" : "bg-surface-3")} />
            ))}
          </div>
          <p className="mt-2 text-sm font-bold capitalize">{data.confidence}</p>
          <p className="text-muted text-xs">Based on {data.stats.dataPoints} price points</p>
        </div>
      </div>
    </Card>
  );
}
