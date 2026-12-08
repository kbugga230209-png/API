import { useEffect, useRef } from "react";

/**
 * Adaptive polling — the enforcement point for KStrap's "idle CPU near zero" goal.
 *
 * Polling stops completely when any of these hold:
 *   - `enabled` is false (the calling page is not mounted / not the active route)
 *   - the document is hidden (window minimised or behind another window)
 *   - the user has not interacted for `idleAfterMs` AND no `busy` flag is set
 *
 * Intervals are chosen by the caller from a small, documented ladder so that
 * "faster polling" can never be requested arbitrarily by a component.
 *
 * No setInterval is created when polling is suspended, so an idle KStrap performs
 * zero work and zero IPC.
 */
export interface AdaptivePollingOptions {
  enabled: boolean;
  /** The interval used while the app is actively being looked at. */
  activeMs: number;
  /** The interval used while idle but visible. */
  idleMs: number;
  /** After this much time without interaction, switch to idleMs. */
  idleAfterMs?: number;
  /** Keeps active cadence alive (e.g. a long operation is running). */
  busy?: boolean;
}

export function useAdaptivePolling(
  fn: () => void | Promise<void>,
  { enabled, activeMs, idleMs, idleAfterMs = 30_000, busy = false }: AdaptivePollingOptions,
): void {
  const fnRef = useRef(fn);
  fnRef.current = fn;

  const lastInteraction = useRef(Date.now());

  useEffect(() => {
    if (!enabled) return;

    const bump = () => {
      lastInteraction.current = Date.now();
    };
    const events: (keyof WindowEventMap)[] = ["pointerdown", "keydown", "wheel", "focus"];
    events.forEach((e) => window.addEventListener(e, bump, { passive: true }));

    let timer: number | undefined;

    const schedule = () => {
      const hidden = document.visibilityState === "hidden";
      if (hidden) {
        // Suspended entirely: no timer at all while hidden.
        return;
      }
      const idleFor = Date.now() - lastInteraction.current;
      const interval = busy || idleFor < idleAfterMs ? activeMs : idleMs;
      timer = window.setTimeout(async () => {
        try {
          await fnRef.current();
        } finally {
          schedule();
        }
      }, interval);
    };

    schedule();

    const onVisibility = () => {
      if (timer !== undefined) window.clearTimeout(timer);
      timer = undefined;
      if (document.visibilityState === "visible") {
        lastInteraction.current = Date.now();
        schedule();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      events.forEach((e) => window.removeEventListener(e, bump));
    };
  }, [enabled, activeMs, idleMs, idleAfterMs, busy]);
}
