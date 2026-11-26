"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, Bell, CalendarDays, CircleUserRound, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, EmptyState, ErrorState, Skeleton } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { useAlerts, useDashboardStats, useMe, useUpdateProfile } from "@/lib/client/hooks";
import { ClientApiError } from "@/lib/client/api";
import { formatDateTime, formatINR } from "@/lib/utils/format";

export function SettingsView() {
  const { data: me, isLoading, isError } = useMe();
  const { data: stats } = useDashboardStats();
  const { data: history, isLoading: historyLoading, isError: historyError, refetch } = useAlerts({ page: 1, pageSize: 5 });
  const updateProfile = useUpdateProfile();
  const toast = useToast();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");

  useEffect(() => {
    if (me) {
      setName(me.name);
      setEmail(me.email);
    }
  }, [me]);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await updateProfile.mutateAsync({ name, email });
      toast.success("Profile details updated");
    } catch (error) {
      toast.error(error instanceof ClientApiError ? error.message : "Could not update your profile");
    }
  }

  if (isError) return <ErrorState message="We couldn't load your account details." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-muted text-xs font-semibold uppercase tracking-[.16em]">Your account</p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight">Profile &amp; settings</h1>
          <p className="text-muted mt-2 text-sm">Manage your details and revisit the price alerts we’ve sent.</p>
        </div>
        <Link href="/alerts" className="text-primary inline-flex items-center gap-2 text-sm font-semibold hover:underline">
          Full alert history <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>

      {isLoading || !me ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]"><Skeleton className="h-72" /><Skeleton className="h-72" /></div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
          <Card className="p-5 sm:p-6">
            <div className="mb-6 flex items-center gap-3">
              <span className="bg-primary-soft text-primary grid size-11 place-items-center rounded-xl"><CircleUserRound className="size-5" aria-hidden /></span>
              <div><h2 className="font-bold">Personal details</h2><p className="text-muted text-sm">Update the name and email on your account.</p></div>
            </div>
            <form onSubmit={saveProfile} className="max-w-2xl space-y-4">
              <Input label="Full name" name="name" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={80} required />
              <Input label="Email address" name="email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
              <div className="pt-2"><Button type="submit" loading={updateProfile.isPending}>Save details</Button></div>
            </form>
          </Card>

          <Card className="flex flex-col p-5 sm:p-6">
            <div className="mb-5 flex items-center gap-3">
              <span className="bg-primary-soft text-primary grid size-11 place-items-center rounded-xl"><ShieldCheck className="size-5" aria-hidden /></span>
              <div><h2 className="font-bold">Account overview</h2><p className="text-muted text-sm">Your PriceWatch membership.</p></div>
            </div>
            <dl className="divide-border divide-y text-sm">
              <div className="flex justify-between gap-3 py-3"><dt className="text-muted">Plan</dt><dd className="font-semibold capitalize">{me.plan}</dd></div>
              <div className="flex justify-between gap-3 py-3"><dt className="text-muted">Products tracked</dt><dd className="font-semibold">{stats?.productsTracked ?? "—"}</dd></div>
              <div className="flex justify-between gap-3 py-3"><dt className="text-muted">Telegram</dt><dd className="font-semibold">{me.telegramConnected ? "Connected" : "Not connected"}</dd></div>
              <div className="flex justify-between gap-3 py-3"><dt className="text-muted">Member since</dt><dd className="font-semibold">{new Date(me.createdAt).toLocaleDateString("en-IN", { month: "short", year: "numeric", timeZone: "UTC" })}</dd></div>
            </dl>
            <Link href="/alerts" className="text-primary mt-auto inline-flex items-center gap-2 pt-5 text-sm font-semibold hover:underline">View your activity <ArrowRight className="size-4" aria-hidden /></Link>
          </Card>
        </div>
      )}

      <section aria-labelledby="profile-history-title" className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div><p className="text-muted text-xs font-semibold uppercase tracking-[.16em]">Recent activity</p><h2 id="profile-history-title" className="mt-1 text-xl font-bold">Price alert history</h2></div>
          <Link href="/alerts" className="text-primary text-sm font-semibold hover:underline">See all</Link>
        </div>
        {historyLoading ? <Skeleton className="h-44" /> : historyError ? <ErrorState message="Couldn't load your recent history." onRetry={() => void refetch()} /> : !history?.items.length ? (
          <EmptyState icon={<Bell className="size-5" aria-hidden />} title="No alerts yet" description="Price drop alerts for your tracked products will show up here." />
        ) : (
          <Card className="divide-border divide-y">
            {history.items.map((item) => (
              <Link key={item.id} href={`/products/${item.productId}`} className="flex flex-wrap items-center justify-between gap-3 p-4 transition hover:bg-surface-2 sm:px-5">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{item.productName}</span>
                  <span className="text-muted mt-1 flex items-center gap-1.5 text-xs"><CalendarDays className="size-3.5" aria-hidden />{formatDateTime(item.sentAt)} · {item.channel}</span>
                </span>
                <span className="text-right"><span className="block text-sm font-bold">{formatINR(item.oldPrice)} <span className="text-muted">→</span> {formatINR(item.newPrice)}</span><span className="text-success text-xs">Saved {formatINR(item.savings)} ({item.dropPercent.toFixed(0)}%)</span></span>
              </Link>
            ))}
          </Card>
        )}
      </section>
    </div>
  );
}
