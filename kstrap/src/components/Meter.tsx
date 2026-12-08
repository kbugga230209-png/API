import { cn } from "@/lib/cn";
import { loadLevel } from "@/lib/format";

const barTone = {
  idle: "bg-charcoal-400",
  ok: "bg-signal-ok",
  warn: "bg-signal-warn",
  bad: "bg-signal-bad",
} as const;

interface MeterProps {
  /** 0..100. Pass null when unmeasurable. */
  value: number | null;
  label: string;
  detail?: string;
  /** Shows the numeric value at the right. */
  showValue?: boolean;
}

/**
 * A utilisation bar. Deliberately not animated on every tick: a bar that springs
 * on each poll causes constant repaints for no informational gain (see PERFORMANCE).
 * Only the width transitions, and only over 220ms.
 */
export function Meter({ value, label, detail, showValue = true }: MeterProps) {
  const level = loadLevel(value);
  const clamped = value === null ? 0 : Math.max(0, Math.min(100, value));

  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <span className="k-label">{label}</span>
        {showValue && (
          <span className="k-num text-xs text-ash-300">
            {value === null ? "Unavailable" : `${Math.round(value)}%`}
          </span>
        )}
      </div>
      <div
        role="meter"
        aria-label={label}
        aria-valuenow={value ?? undefined}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-1.5 w-full overflow-hidden rounded-full bg-charcoal-600/60"
      >
        <div
          className={cn("h-full rounded-full transition-[width] duration-200 ease-out", barTone[level])}
          style={{ width: `${clamped}%` }}
        />
      </div>
      {detail && <p className="mt-1.5 text-2xs text-ash-400">{detail}</p>}
    </div>
  );
}
