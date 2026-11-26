"use client";

import Link from "next/link";
import { useState } from "react";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, EmptyState, ErrorState, Skeleton } from "@/components/ui/Card";
import { useAlerts } from "@/lib/client/hooks";
import { formatDateTime, formatINR } from "@/lib/utils/format";
import { CHANNELS } from "@/types";

export function AlertsView() {
  const [page, setPage] = useState(1);
  const [channel, setChannel] = useState<string>("");
  const { data, isLoading, isError, refetch } = useAlerts({
    page,
    pageSize: 20,
    channel: channel || undefined,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Alerts &amp; History</h1>
          <p className="text-muted text-sm">Every price-drop alert we&apos;ve sent you.</p>
        </div>
        <select
          aria-label="Filter by channel"
          value={channel}
          onChange={(e) => {
            setChannel(e.target.value);
            setPage(1);
          }}
          className="border-border bg-surface rounded-md border px-3 py-2 text-sm"
        >
          <option value="">All channels</option>
          {CHANNELS.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-20" />
          ))}
        </div>
      ) : isError ? (
        <ErrorState message="Couldn't load alerts." onRetry={() => refetch()} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          icon={<Bell className="size-6" aria-hidden />}
          title="No alerts yet"
          description="You'll see an entry here whenever a tracked product hits your alert trigger."
        />
      ) : (
        <>
          <ul className="space-y-3">
            {data.items.map((a) => (
              <li key={a.id}>
                <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <Link href={`/products/${a.productId}`} className="font-bold hover:underline">
                      {a.productName}
                    </Link>
                    <p className="text-muted text-xs">
                      {formatDateTime(a.sentAt)} · via {a.channel}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold">
                      {formatINR(a.oldPrice)} → {formatINR(a.newPrice)}
                    </p>
                    <p className="text-success text-xs">
                      save {formatINR(a.savings)} ({a.dropPercent.toFixed(0)}%)
                    </p>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between">
            <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Previous
            </Button>
            <span className="text-muted text-sm">
              Page {data.page} of {data.totalPages}
            </span>
            <Button
              variant="secondary"
              size="sm"
              disabled={page >= data.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
