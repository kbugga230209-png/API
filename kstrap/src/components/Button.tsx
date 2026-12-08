import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  // The electric-red primary is used sparingly: one per view, ideally.
  primary:
    "bg-ember-500 text-white hover:bg-ember-400 active:bg-ember-600 shadow-ember border border-ember-400/40 disabled:bg-charcoal-600 disabled:text-ash-400 disabled:shadow-none disabled:border-transparent",
  secondary:
    "bg-charcoal-600/70 text-white hover:bg-charcoal-500 active:bg-charcoal-600 border border-charcoal-500/60 disabled:bg-charcoal-700 disabled:text-ash-400 disabled:border-transparent",
  ghost:
    "bg-transparent text-ash-200 hover:bg-charcoal-600/50 hover:text-white border border-transparent disabled:text-ash-400/60",
  danger:
    "bg-transparent text-signal-bad border border-signal-bad/45 hover:bg-signal-bad/10 disabled:opacity-40",
};

const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-xs rounded-lg gap-1.5",
  md: "h-10 px-4 text-sm rounded-lg gap-2",
  lg: "h-12 px-6 text-[0.95rem] rounded-xl gap-2.5 font-semibold",
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
  /** Set for async actions: renders a spinner and blocks double-submit. */
  busy?: boolean;
  full?: boolean;
}

export function Button({
  variant = "secondary",
  size = "md",
  icon,
  busy,
  full,
  className,
  children,
  disabled,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={cn(
        "inline-flex select-none items-center justify-center whitespace-nowrap font-medium transition-colors duration-150",
        "disabled:cursor-not-allowed",
        variants[variant],
        sizes[size],
        full && "w-full",
        className,
      )}
      {...rest}
    >
      {busy ? (
        <span
          aria-hidden
          className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      ) : (
        icon
      )}
      {children}
    </button>
  );
}
