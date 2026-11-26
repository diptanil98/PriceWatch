"use client";

import { History } from "lucide-react";
import { Card, Skeleton } from "@/components/ui/Card";
import { useAlerts } from "@/lib/client/hooks";
import { formatDateTime, formatINR } from "@/lib/utils/format";

export function AlertTimeline({ productId }: { productId: string }) {
  const { data, isLoading, isError } = useAlerts({ productId, pageSize: 8 });
  return (
    <Card className="p-5">
      <h2 className="mb-4 flex items-center gap-2 text-lg font-bold">
        <History className="text-primary size-5" aria-hidden /> Alert &amp; price log
      </h2>
      {isLoading ? (
        <Skeleton className="h-32" />
      ) : isError ? (
        <p role="alert" className="text-danger text-sm">Couldn&apos;t load alert history.</p>
      ) : !data || data.items.length === 0 ? (
        <p className="text-muted text-sm">No alerts yet. You&apos;ll see an entry here whenever a trigger fires.</p>
      ) : (
        <ol className="border-border relative ml-2 space-y-5 border-l pl-5">
          {data.items.map((a) => (
            <li key={a.id} className="relative">
              <span className="bg-success ring-surface absolute top-1 -left-[26px] size-3 rounded-full ring-4" aria-hidden />
              <p className="text-sm font-bold">
                {formatINR(a.oldPrice)} → {formatINR(a.newPrice)}{" "}
                <span className="text-success text-xs">save {formatINR(a.savings)}</span>
              </p>
              <p className="text-muted text-xs">
                {formatDateTime(a.sentAt)} · via {a.channel}
              </p>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
