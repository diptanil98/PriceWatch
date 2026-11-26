"use client";

import { createContext, useContext, useEffect, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, House, LayoutDashboard, LogOut, Plus, Search, Settings } from "lucide-react";
import { AddProductModal } from "@/components/product/AddProductModal";
import { Logo } from "@/components/layout/Logo";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Card";
import { api } from "@/lib/client/api";
import { useDashboardStats, useMe } from "@/lib/client/hooks";
import { cn } from "@/lib/utils/cn";

const NAV = [
  { href: "/", label: "Home", icon: House },
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/alerts", label: "Alerts & History", icon: Bell },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

interface ShellCtx {
  openAddProduct: () => void;
}
const ShellContext = createContext<ShellCtx>({ openAddProduct: () => undefined });
export const useShell = (): ShellCtx => useContext(ShellContext);

function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`) || (href === "/dashboard" && pathname.startsWith("/products"));
}

function UserBlock() {
  const { data: me } = useMe();
  async function logout() {
    await api("/api/auth/logout", { method: "POST" });
    window.location.replace("/");
  }
  return (
    <div className="border-border flex items-center gap-2 border-t p-3">
      <span className="bg-primary-soft text-primary flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-bold">
        {me ? me.name.slice(0, 1).toUpperCase() : "…"}
      </span>
      <Link href="/settings" aria-label="Open profile and settings" className="min-w-0 flex-1 rounded-sm hover:opacity-80 focus-visible:outline-2 focus-visible:outline-primary">
        {me ? (
          <>
            <p className="truncate text-sm font-semibold">{me.name}</p>
            <p className="text-muted text-xs">
              {me.plan === "premium" ? "Premium ₹99/mo" : "Free plan"}
            </p>
          </>
        ) : (
          <Skeleton className="h-8 w-full" />
        )}
      </Link>
      <ThemeToggle />
      <button
        onClick={logout}
        aria-label="Log out"
        className="text-muted hover:text-foreground hover:bg-surface-2 rounded-md p-2"
      >
        <LogOut className="size-4" />
      </button>
    </div>
  );
}

function Sidebar() {
  const pathname = usePathname();
  const { data: stats } = useDashboardStats();
  return (
    <aside className="border-border bg-surface fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r md:flex">
      <div className="flex items-center gap-2 p-5">
        <Logo href="/dashboard" />
        <Badge tone="success">PRO</Badge>
      </div>
      <nav aria-label="Main" className="px-3">
        <p className="text-muted px-2 pb-2 text-[11px] font-bold tracking-widest">NAVIGATION</p>
        <ul className="space-y-1">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition",
                    active
                      ? "bg-primary text-primary-fg"
                      : "text-muted hover:bg-surface-2 hover:text-foreground",
                  )}
                >
                  <Icon className="size-4" aria-hidden />
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="mt-6 px-3">
        <div className="flex items-center justify-between px-2 pb-2">
          <p className="text-muted text-[11px] font-bold tracking-widest">TRACKED STORES</p>
          <span className="text-success text-[11px] font-semibold">Live</span>
        </div>
        <ul className="bg-surface-2 space-y-2 rounded-lg p-3 text-sm">
          {!stats && <Skeleton className="h-16" />}
          {stats?.stores.length === 0 && <li className="text-muted text-xs">No stores tracked yet</li>}
          {stats?.stores.map((s) => (
            <li key={s.store} className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <span className="bg-success size-1.5 rounded-full" aria-hidden />
                {s.store}
              </span>
              <span className="text-muted text-xs">{s.count} URL{s.count === 1 ? "" : "s"}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-auto">
        <UserBlock />
      </div>
    </aside>
  );
}

function BottomTabs() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Main"
      className="border-border bg-surface fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t md:hidden"
    >
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium",
              active ? "text-primary" : "text-muted",
            )}
          >
            <Icon className="size-5" aria-hidden />
            {label.split(" ")[0]}
          </Link>
        );
      })}
    </nav>
  );
}

function Topbar({ onAdd }: { onAdd: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        document.getElementById("global-search")?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function submit(e: FormEvent) {
    e.preventDefault();
    router.push(q.trim() ? `/dashboard?q=${encodeURIComponent(q.trim())}` : "/dashboard");
  }

  return (
    <header className="border-border bg-background/90 sticky top-0 z-20 flex items-center gap-3 border-b px-4 py-3 backdrop-blur md:px-6">
      <div className="md:hidden">
        <Logo href="/dashboard" />
      </div>
      <form onSubmit={submit} role="search" className="relative hidden max-w-xl flex-1 sm:block">
        <Search className="text-muted absolute top-1/2 left-3 size-4 -translate-y-1/2" aria-hidden />
        <input
          id="global-search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Search tracked products"
          placeholder="Search tracked products…"
          className="bg-surface border-border focus:border-primary h-10 w-full rounded-lg border pr-14 pl-9 text-sm"
        />
        <kbd className="text-muted bg-surface-2 absolute top-1/2 right-3 -translate-y-1/2 rounded px-1.5 text-[10px]">
          Ctrl K
        </kbd>
      </form>
      <div className="ml-auto flex items-center gap-2">
        <span className="bg-surface border-border hidden rounded-md border px-2.5 py-1.5 text-[11px] font-semibold lg:block">
          CURRENCY: <span className="text-primary">₹ INR</span>
        </span>
        <Button onClick={onAdd} size="sm" className="h-9">
          <Plus className="size-4" aria-hidden />
          <span className="hidden sm:inline">Track Product</span>
          <span className="sm:hidden">Add</span>
        </Button>
        <Link
          href="/alerts"
          aria-label="Alerts"
          className="text-muted hover:text-foreground hover:bg-surface-2 rounded-md p-2"
        >
          <Bell className="size-5" />
        </Link>
        <div className="md:hidden">
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [addOpen, setAddOpen] = useState(false);
  const { error } = useMe();
  const router = useRouter();

  useEffect(() => {
    if (error) router.replace("/login");
  }, [error, router]);

  return (
    <ShellContext.Provider value={{ openAddProduct: () => setAddOpen(true) }}>
      <Sidebar />
      <div className="md:pl-64">
        <Topbar onAdd={() => setAddOpen(true)} />
        <main id="main" className="mx-auto max-w-[1400px] p-4 pb-24 md:p-6 md:pb-8">
          {children}
        </main>
      </div>
      <BottomTabs />
      <AddProductModal open={addOpen} onClose={() => setAddOpen(false)} />
    </ShellContext.Provider>
  );
}
