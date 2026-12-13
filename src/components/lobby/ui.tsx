import { forwardRef, type ButtonHTMLAttributes, type InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export const PrimaryButton = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement>>(
  ({ className, ...p }, ref) => (
    <button
      ref={ref}
      className={cn(
        "flex min-h-12 w-full items-center justify-center rounded-2xl bg-primary px-6 text-base font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...p}
    />
  ),
);
PrimaryButton.displayName = "PrimaryButton";

export const GhostButton = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement>>(
  ({ className, ...p }, ref) => (
    <button
      ref={ref}
      className={cn(
        "flex min-h-12 w-full items-center justify-center rounded-2xl border border-border-strong px-6 font-medium hover:bg-card disabled:opacity-50",
        className,
      )}
      {...p}
    />
  ),
);
GhostButton.displayName = "GhostButton";

export const TextInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { label: string }>(
  ({ label, className, id, ...p }, ref) => (
    <label className="block" htmlFor={id}>
      <span className="mb-1.5 block text-sm text-secondary-foreground">{label}</span>
      <input
        ref={ref}
        id={id}
        className={cn(
          "min-h-12 w-full rounded-xl border border-border bg-surface-2 px-4 text-base text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none",
          className,
        )}
        {...p}
      />
    </label>
  ),
);
TextInput.displayName = "TextInput";

export function FormError({ children }: { children?: string | null }) {
  if (!children) return null;
  return (
    <p role="alert" className="rounded-xl border border-destructive/40 bg-surface-2 px-4 py-3 text-sm text-destructive">
      {children}
    </p>
  );
}
