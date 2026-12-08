import { create } from "zustand";
import { persist } from "zustand/middleware";

export type Cadence = "efficient" | "balanced" | "detailed";

interface SettingsState {
  cadence: Cadence;
  snapshotRetention: number;
  set: <K extends keyof Omit<SettingsState, "set" | "reset">>(key: K, value: SettingsState[K]) => void;
  reset: () => void;
}

const defaults = { cadence: "balanced" as Cadence, snapshotRetention: 20 };

/**
 * User preferences, persisted to localStorage.
 *
 * These are UI preferences only. Anything that changes the system lives in the
 * SQLite database so that Rust can validate it — the frontend never holds
 * authoritative state for a privileged operation.
 */
export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      ...defaults,
      set: (key, value) => set({ [key]: value } as Partial<SettingsState>),
      reset: () => set(defaults),
    }),
    { name: "kstrap.settings", version: 1 },
  ),
);

/** Documented interval ladder. Components must not invent their own numbers. */
export function cadenceIntervals(c: Cadence): { activeMs: number; idleMs: number } {
  switch (c) {
    case "efficient":
      return { activeMs: 3000, idleMs: 15_000 };
    case "detailed":
      return { activeMs: 500, idleMs: 5000 };
    default:
      return { activeMs: 1000, idleMs: 5000 };
  }
}
