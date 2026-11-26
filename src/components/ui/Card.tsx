import type { HTMLAttributes, ReactNode } from "react";
import { AlertTriangle, Inbox } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils/cn";

export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("bg-surface border-border rounded-xl border", className)} {...rest} />;
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("skeleton", className)} />;
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <Card className="flex flex-col items-center gap-3 border-dashed px-6 py-14 text-center">
      <div className="bg-primary-soft text-primary flex size-12 items-center justify-center rounded-full">
        {icon ?? <Inbox className="size-6" aria-hidden />}
      </div>
      <h3 className="text-lg font-bold">{title}</h3>
      <p className="text-muted max-w-sm text-sm">{description}</p>
      {action}
    </Card>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Card role="alert" className="border-danger/40 flex flex-col items-center gap-3 px-6 py-12 text-center">
      <AlertTriangle className="text-danger size-8" aria-hidden />
      <p className="text-sm font-semibold">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Try again
        </Button>
      )}
    </Card>
  );
}
