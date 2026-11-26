import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  leading?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, error, hint, leading, className, id, ...rest },
  ref,
) {
  const auto = useId();
  const inputId = id ?? auto;
  const describedBy = error ? `${inputId}-err` : hint ? `${inputId}-hint` : undefined;
  return (
    <div className="w-full">
      {label && (
        <label htmlFor={inputId} className="text-muted mb-1.5 block text-xs font-semibold">
          {label}
        </label>
      )}
      <div className="relative">
        {leading && (
          <span className="text-muted pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm">
            {leading}
          </span>
        )}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            "bg-surface-2 text-foreground placeholder:text-muted/70 h-10 w-full rounded-lg border px-3 text-sm transition",
            error ? "border-danger" : "border-border focus:border-primary",
            leading && "pl-8",
            className,
          )}
          {...rest}
        />
      </div>
      {error ? (
        <p id={`${inputId}-err`} role="alert" className="text-danger mt-1 text-xs">
          {error}
        </p>
      ) : hint ? (
        <p id={`${inputId}-hint`} className="text-muted mt-1 text-xs">
          {hint}
        </p>
      ) : null}
    </div>
  );
});
