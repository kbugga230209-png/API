import { cn } from "@/lib/cn";
import { formatMetric } from "@/lib/format";

/**
 * Renders a single measured value.
 *
 * The core honesty primitive of the UI: a null measurement renders as an explicit
 * "Unavailable" with a tooltip explaining why, never as "0". If you are tempted to
 * pass 0 because a value is missing, pass null instead.
 */
interface MetricValueProps {
  value: number | null | undefined;
  unit?: string;
  /** Decimal places. Defaults to 0. */
  precision?: number;
  /** Shown when value is null. */
  unavailableLabel?: string;
  /** Explain *why* it is unavailable — required for honesty, optional for brevity. */
  unavailableReason?: string;
  className?: string;
  size?: "sm" | "md" | "lg";
}

const sizing = {
  sm: "text-lg",
  md: "text-2xl",
  lg: "text-[2.6rem] leading-none",
} as const;

export function MetricValue({
  value,
  unit,
  precision = 0,
  unavailableLabel = "Unavailable",
  unavailableReason,
  className,
  size = "md",
}: MetricValueProps) {
  const available = value !== null && value !== undefined && Number.isFinite(value);

  if (!available) {
    return (
      <span
        title={unavailableReason ?? "This value could not be measured on this system."}
        className={cn("k-num text-ash-400/80", sizing[size], className)}
      >
        <span className="text-sm font-normal">{unavailableLabel}</span>
      </span>
    );
  }

  const formatted = formatMetric(value, precision);

  return (
    <span className={cn("k-num", sizing[size], className)}>
      {formatted}
      {unit && <span className="ml-0.5 text-[0.55em] font-normal text-ash-400">{unit}</span>}
    </span>
  );
}
