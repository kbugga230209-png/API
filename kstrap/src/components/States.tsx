import type { ReactNode } from "react";
import { Button } from "./Button";
import { CommandError } from "@/services/api";

/**
 * Loading / Empty / Error states.
 *
 * The brief forbids fake progress bars and dead buttons. These components exist so
 * that every page has a real, informative state for each of those three situations
 * instead of falling back to a spinner or a blank panel.
 */

export function LoadingState({ label = "Reading data…" }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="flex items-center gap-3 py-8 text-sm text-ash-400">
      <span
        aria-hidden
        className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-ash-400 border-t-transparent"
      />
      {label}
    </div>
  );
}

/**
 * Skeleton for metric cards. A skeleton is honest — it says "loading" — whereas a
 * progress bar with invented progress is not.
 */
export function SkeletonBlock({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={`animate-pulse rounded-lg bg-charcoal-600/40 ${className ?? "h-16 w-full"}`}
    />
  );
}

export function EmptyState({
  title,
  detail,
  icon,
  action,
}: {
  title: string;
  detail: string;
  icon?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      {icon && <div className="mb-3 text-ash-400/70">{icon}</div>}
      <p className="text-sm font-medium text-white">{title}</p>
      <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-ash-400">{detail}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/**
 * Error state that discloses the machine-readable code. Users reporting a bug can
 * quote the code, which is stable, instead of a prose message that may change.
 */
export function ErrorState({
  error,
  onRetry,
  context,
}: {
  error: unknown;
  onRetry?: () => void;
  context?: string;
}) {
  const isCmd = error instanceof CommandError;
  const code = isCmd ? error.code : "internal";
  const message = isCmd
    ? error.message
    : error instanceof Error
      ? error.message
      : "An unexpected error occurred.";

  const isUnsupported = code === "unsupported";

  return (
    <div
      role="alert"
      className="rounded-xl2 border border-signal-bad/25 bg-signal-bad/[0.04] p-4"
    >
      <p className="text-sm font-medium text-white">
        {context ?? "Could not load this data"}
      </p>
      <p className="mt-1 text-xs leading-relaxed text-ash-300">{message}</p>
      <div className="mt-3 flex items-center gap-3">
        <code className="rounded bg-charcoal-700/70 px-1.5 py-0.5 font-mono text-2xs text-ash-300">
          {code}
        </code>
        {onRetry && !isUnsupported && (
          <Button size="sm" variant="ghost" onClick={onRetry}>
            Retry
          </Button>
        )}
      </div>
    </div>
  );
}
