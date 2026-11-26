"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils/cn";

/** Accessible modal built on the native <dialog> (focus trap + Esc handling for free). */
export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  eyebrow,
  description,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  eyebrow?: ReactNode;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      aria-labelledby="modal-title"
      className={cn(
        "bg-surface text-foreground border-border m-auto max-h-[92vh] w-[min(56rem,calc(100%-1rem))] overflow-hidden rounded-2xl border p-0 shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm",
        className,
      )}
    >
      {open && (
        <div className="flex max-h-[92vh] flex-col">
          <header className="border-border flex items-start justify-between gap-4 border-b p-5">
            <div>
              {eyebrow}
              <h2 id="modal-title" className="mt-1 text-2xl font-bold">
                {title}
              </h2>
              {description && <p className="text-muted mt-1 max-w-xl text-sm">{description}</p>}
            </div>
            <button
              onClick={onClose}
              aria-label="Close dialog"
              className="text-muted hover:bg-surface-2 hover:text-foreground rounded-md p-1.5"
            >
              <X className="size-5" />
            </button>
          </header>
          <div className="flex-1 overflow-y-auto">{children}</div>
          {footer && <footer className="border-border border-t p-4">{footer}</footer>}
        </div>
      )}
    </dialog>
  );
}
