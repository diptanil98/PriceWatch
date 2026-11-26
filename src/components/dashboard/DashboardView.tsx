"use client";

import { Suspense, useEffect, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  Flame,
  LayoutGrid,
  List,
  PackageSearch,
  PiggyBank,
  Plus,
  Search,
  Tag,
} from "lucide-react";
import { useShell } from "@/components/layout/AppShell";
import { ProductCard } from "@/components/product/ProductCard";
import { Button } from "@/components/ui/Button";
import { Card, EmptyState, ErrorState, Skeleton } from "@/components/ui/Card";
import { useDashboardStats, useProducts } from "@/lib/client/hooks";
import { cn } from "@/lib/utils/cn";
import { formatDateTime, formatINR, timeAgo } from "@/lib/utils/format";

function StatCard({
  label,
  value,
  sub,
  icon,
}: {
  label: string;
  value: ReactNode;
  sub: string;
  icon: ReactNode;
}) {
  return (
    <Card className="flex items-start justify-between p-5">
      <div>
        <p className="text-muted text-[11px] font-bold tracking-widest">{label}</p>
        <p className="mt-2 text-3xl font-extrabold tracking-tight">{value}</p>
        <p className="text-muted mt-1 text-xs">{sub}</p>
      </div>
      <span className="bg-primary-soft text-primary flex size-10 items-center justify-center rounded-lg">
        {icon}
      </span>
    </Card>
  );
}

function StatsRow() {
  const { data, isLoading, isError } = useDashboardStats();
  if (isLoading) {
    return (
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
    );
  }
  if (isError || !data) return <ErrorState message="Couldn't load your stats." />;
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <StatCard
        label="PRODUCTS TRACKED"
        value={data.productsTracked}
        sub={`${data.activeProducts} active · ${data.pausedProducts} paused`}
        icon={<Tag className="size-5" />}
      />
      <StatCard
        label="ACTIVE PRICE ALERTS"
        value={data.activeAlerts}
        sub="armed triggers"
        icon={<Bell className="size-5" />}
      />
      <StatCard
        label="POTENTIAL SAVINGS"
        value={formatINR(data.totalPotentialSavings)}
        sub="vs. highest recorded price"
        icon={<PiggyBank className="size-5" />}
      />
      <StatCard
        label="DEALS THIS WEEK"
        value={data.dealsThisWeek}
        sub="products with a price alert"
        icon={<Flame className="size-5" />}
      />
    </div>
  );
}

function SyncBanner() {
  const { data } = useDashboardStats();
  if (!data) return null;
  const next = data.nextCheckAt
    ? new Date(data.nextCheckAt) <= new Date()
      ? "due now"
      : formatDateTime(data.nextCheckAt)
    : "n/a";
  return (
    <Card className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs">
      <span className="flex items-center gap-2">
        <span className="bg-success size-2 animate-pulse rounded-full" aria-hidden />
        <strong className="text-success tracking-wide">TRACKER STATUS</strong>
        <span className="text-muted">
          Last price check: {data.lastCheckedAt ? timeAgo(data.lastCheckedAt) : "waiting for first check"}
        </span>
      </span>
      <span className="text-muted">Next scheduled check: {next}</span>
    </Card>
  );
}

const STATUS = [
  { value: "", label: "All" },
  { value: "active", label: "Active" },
  { value: "paused", label: "Paused" },
] as const;
const STORE_OPTIONS = ["", "Amazon", "Flipkart", "Croma", "Reliance", "Other"] as const;
const SORTS = [
  { value: "recent", label: "Recently added" },
  { value: "drop", label: "Biggest price drop %" },
  { value: "target", label: "Nearest to target" },
  { value: "name", label: "Name A-Z" },
] as const;

function DashboardInner() {
  const sp = useSearchParams();
  const { openAddProduct } = useShell();
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [debounced, setDebounced] = useState(q);
  const [status, setStatus] = useState("");
  const [store, setStore] = useState("");
  const [sort, setSort] = useState("recent");
  const [page, setPage] = useState(1);
  const [layout, setLayout] = useState<"grid" | "list">("grid");

  const urlQ = sp.get("q") ?? "";
  useEffect(() => setQ(urlQ), [urlQ]);
  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(q);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  const { data, isLoading, isError, refetch, isFetching } = useProducts({
    q: debounced,
    status,
    store,
    sort,
    page,
    pageSize: 9,
  });
  const filtered = Boolean(debounced || status || store);

  return (
    <div className="space-y-5">
      <SyncBanner />
      <StatsRow />

      <Card className="flex flex-wrap items-center gap-3 p-3">
        <div className="relative min-w-[200px] flex-1">
          <Search className="text-muted absolute top-1/2 left-3 size-4 -translate-y-1/2" aria-hidden />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Filter by product name"
            placeholder="Filter by product name..."
            className="bg-surface-2 border-border focus:border-primary h-10 w-full rounded-lg border pl-9 text-sm"
          />
        </div>
        <select
          aria-label="Filter by marketplace"
          value={store}
          onChange={(e) => {
            setStore(e.target.value);
            setPage(1);
          }}
          className="bg-surface-2 border-border h-10 rounded-lg border px-3 text-sm"
        >
          {STORE_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {s || "All marketplaces"}
            </option>
          ))}
        </select>
        <select
          aria-label="Sort products"
          value={sort}
          onChange={(e) => {
            setSort(e.target.value);
            setPage(1);
          }}
          className="bg-surface-2 border-border h-10 rounded-lg border px-3 text-sm"
        >
          {SORTS.map((s) => (
            <option key={s.value} value={s.value}>
              Sort: {s.label}
            </option>
          ))}
        </select>
        <div role="group" aria-label="Layout" className="bg-surface-2 border-border flex rounded-lg border p-0.5">
          {(
            [
              ["grid", LayoutGrid],
              ["list", List],
            ] as const
          ).map(([k, Icon]) => (
            <button
              key={k}
              onClick={() => setLayout(k)}
              aria-pressed={layout === k}
              aria-label={`${k} view`}
              className={cn("rounded-md p-2", layout === k ? "bg-primary text-primary-fg" : "text-muted")}
            >
              <Icon className="size-4" />
            </button>
          ))}
        </div>
        <Button onClick={openAddProduct}>
          <Plus className="size-4" aria-hidden /> Track New Product
        </Button>
      </Card>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Status filter">
        {STATUS.map((s) => (
          <button
            key={s.value}
            onClick={() => {
              setStatus(s.value);
              setPage(1);
            }}
            aria-pressed={status === s.value}
            className={cn(
              "rounded-full px-3.5 py-1.5 text-xs font-semibold",
              status === s.value ? "bg-primary text-primary-fg" : "bg-surface-2 text-muted hover:text-foreground",
            )}
          >
            {s.label}
            {s.value === "" && data ? ` (${data.total})` : ""}
          </button>
        ))}
        {isFetching && !isLoading && <span className="text-muted self-center text-xs">Updating...</span>}
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-80" />
          ))}
        </div>
      ) : isError ? (
        <ErrorState message="We couldn't load your products." onRetry={() => void refetch()} />
      ) : data && data.items.length === 0 ? (
        filtered ? (
          <EmptyState
            icon={<PackageSearch className="size-6" />}
            title="No products match your filters"
            description="Try clearing the search or changing the marketplace filter."
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  setQ("");
                  setStatus("");
                  setStore("");
                }}
              >
                Clear filters
              </Button>
            }
          />
        ) : (
          <EmptyState
            title="Start tracking your first product"
            description="Paste a product link from Amazon, Flipkart, Croma or Reliance Digital. We'll watch the price and alert you the moment it drops."
            action={
              <Button onClick={openAddProduct}>
                <Plus className="size-4" aria-hidden /> Track New Product
              </Button>
            }
          />
        )
      ) : (
        <>
          <div className={cn("grid gap-4", layout === "grid" ? "md:grid-cols-2 xl:grid-cols-3" : "grid-cols-1")}>
            {data?.items.map((p) => <ProductCard key={p.id} product={p} layout={layout} />)}
          </div>
          {data && data.totalPages > 1 && (
            <nav aria-label="Pagination" className="flex items-center justify-center gap-3">
              <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="Previous page">
                <ChevronLeft className="size-4" />
              </Button>
              <span className="text-muted text-sm">
                Page {data.page} of {data.totalPages}
              </span>
              <Button variant="secondary" size="sm" disabled={page >= data.totalPages} onClick={() => setPage(page + 1)} aria-label="Next page">
                <ChevronRight className="size-4" />
              </Button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}

export function DashboardView() {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <DashboardInner />
    </Suspense>
  );
}
