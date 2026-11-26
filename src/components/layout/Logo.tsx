import Link from "next/link";
import { TrendingDown } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export function Logo({ className, href = "/" }: { className?: string; href?: string }) {
  return (
    <Link href={href} className={cn("flex items-center gap-2 font-bold", className)}>
      <span className="bg-primary text-primary-fg flex size-8 items-center justify-center rounded-lg">
        <TrendingDown className="size-5" aria-hidden />
      </span>
      <span className="text-lg">PriceWatch</span>
    </Link>
  );
}
