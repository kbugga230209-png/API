import { cn } from "@/lib/cn";

export type StatusTone = "ok" | "warn" | "bad" | "idle" | "accent";

const dotTone: Record<StatusTone, string> = {
  ok: "bg-signal-ok shadow-[0_0_8px_-1px_rgba(61,214,140,0.8)]",
  warn: "bg-signal-warn shadow-[0_0_8px_-1px_rgba(242,179,61,0.8)]",
  bad: "bg-signal-bad shadow-[0_0_8px_-1px_rgba(255,49,66,0.85)]",
  idle: "bg-signal-idle",
  accent: "bg-ember-400 shadow-[0_0_8px_-1px_rgba(255,49,66,0.9)]",
};

const textTone: Record<StatusTone, string> = {
  ok: "text-signal-ok",
  warn: "text-signal-warn",
  bad: "text-signal-bad",
  idle: "text-ash-400",
  accent: "text-ember-300",
};

/** A status dot plus label. Colour is never the only signal — text carries it too. */
export function Status({ tone, children }: { tone: StatusTone; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 text-xs font-medium">
      <span aria-hidden className={cn("h-1.5 w-1.5 shrink-0 rounded-full", dotTone[tone])} />
      <span className={textTone[tone]}>{children}</span>
    </span>
  );
}

export function Badge({
  tone = "idle",
  children,
  title,
}: {
  tone?: StatusTone;
  children: React.ReactNode;
  title?: string;
}) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex items-center rounded-md border px-1.5 py-0.5 text-2xs font-medium uppercase tracking-wide",
        tone === "ok" && "border-signal-ok/30 bg-signal-ok/10 text-signal-ok",
        tone === "warn" && "border-signal-warn/30 bg-signal-warn/10 text-signal-warn",
        tone === "bad" && "border-signal-bad/30 bg-signal-bad/10 text-signal-bad",
        tone === "accent" && "border-ember-400/35 bg-ember-500/10 text-ember-300",
        tone === "idle" && "border-charcoal-500/70 bg-charcoal-600/40 text-ash-300",
      )}
    >
      {children}
    </span>
  );
}
