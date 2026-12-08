/**
 * Pure formatting helpers. All unit-tested in src/lib/__tests__/format.test.ts.
 * Kept free of React so they can be tested without a DOM.
 */

/** Formats a number with fixed precision and thousands separators. */
export function formatMetric(value: number, precision = 0): string {
  if (!Number.isFinite(value)) return "—";
  return value.toLocaleString("en-US", {
    minimumFractionDigits: precision,
    maximumFractionDigits: precision,
  });
}

/** 1536 -> "1.50 GB"; 512 -> "512 MB". Negative/NaN -> "—". */
export function formatMb(mb: number | null | undefined): string {
  if (mb === null || mb === undefined || !Number.isFinite(mb) || mb < 0) return "—";
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`;
  return `${Math.round(mb)} MB`;
}

/** 2_500_000 -> "2.5 ms/s"-style short duration. */
export function formatDuration(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms) || ms < 0) return "—";
  if (ms < 1000) return `${Math.round(ms)} ms`;
  const s = ms / 1000;
  if (s < 60) return `${s.toFixed(1)} s`;
  const m = Math.floor(s / 60);
  const rem = Math.round(s % 60);
  if (m < 60) return `${m}m ${rem}s`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}

/** Relative "3 minutes ago" from an ISO timestamp, against an injected now. */
export function timeAgo(iso: string, now: Date = new Date()): string {
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return "unknown";
  const diff = Math.max(0, now.getTime() - then);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins === 1) return "1 minute ago";
  if (mins < 60) return `${mins} minutes ago`;
  const hours = Math.floor(mins / 60);
  if (hours === 1) return "1 hour ago";
  if (hours < 24) return `${hours} hours ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? "yesterday" : `${days} days ago`;
}

/**
 * Maps a 0..100 utilisation figure to a semantic level. Used by meters and
 * status dots so colour means the same thing everywhere in the app.
 */
export function loadLevel(pct: number | null | undefined): "idle" | "ok" | "warn" | "bad" {
  if (pct === null || pct === undefined || !Number.isFinite(pct)) return "idle";
  if (pct >= 90) return "bad";
  if (pct >= 70) return "warn";
  if (pct < 1) return "idle";
  return "ok";
}

/** Jitter classification, per common network-engineering thresholds. */
export function jitterLevel(jitterMs: number | null | undefined): "ok" | "warn" | "bad" | "idle" {
  if (jitterMs === null || jitterMs === undefined || !Number.isFinite(jitterMs)) return "idle";
  if (jitterMs < 15) return "ok";
  if (jitterMs < 40) return "warn";
  return "bad";
}
