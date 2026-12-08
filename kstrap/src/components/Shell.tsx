import { NavLink, useLocation } from "react-router-dom";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Badge } from "./Status";
import { isNative } from "@/services/api";
import {
  IconAlert,
  IconChip,
  IconCog,
  IconDashboard,
  IconGauge,
  IconLayers,
  IconPuzzle,
  IconRocket,
  IconSignal,
  IconSliders,
  IconStethoscope,
} from "./Icons";

interface NavItem {
  to: string;
  label: string;
  icon: (p: { className?: string }) => ReactNode;
}

const groups: { title: string; items: NavItem[] }[] = [
  {
    title: "Play",
    items: [
      { to: "/", label: "Dashboard", icon: IconDashboard },
      { to: "/launcher", label: "Launcher", icon: IconRocket },
    ],
  },
  {
    title: "Tune",
    items: [
      { to: "/performance", label: "Performance", icon: IconGauge },
      { to: "/graphics", label: "Graphics Studio", icon: IconSliders },
      { to: "/profiles", label: "Profiles", icon: IconLayers },
    ],
  },
  {
    title: "Extend",
    items: [
      { to: "/mods", label: "Mod Center", icon: IconPuzzle },
      { to: "/network", label: "Network Lab", icon: IconSignal },
    ],
  },
  {
    title: "System",
    items: [
      { to: "/system", label: "System Information", icon: IconChip },
      { to: "/diagnostics", label: "Diagnostics", icon: IconStethoscope },
      { to: "/settings", label: "Settings", icon: IconCog },
    ],
  },
];

/**
 * Application shell.
 *
 * The sidebar is a <nav> with real links, so Tab order and ScreenReader
 * landmarks behave correctly without custom key handling. The titlebar strip is a
 * drag region in the Tauri build (data-tauri-drag-region) but harmless in a browser.
 */
export function Shell({ children }: { children: ReactNode }) {
  const native = isNative();
  const { pathname } = useLocation();
  const activeGroup = groups.find((g) => g.items.some((i) => i.to === pathname));

  return (
    <div className="flex h-full flex-col">
      <div
        data-tauri-drag-region
        className="flex h-[38px] shrink-0 items-center justify-between border-b border-charcoal-700/50 px-3"
      >
        <div className="flex items-center gap-2" data-tauri-drag-region>
          <div className="grid h-4 w-4 place-items-center rounded-[4px] bg-ember-500">
            <span className="text-[9px] font-black leading-none text-white">K</span>
          </div>
          <span className="text-2xs font-semibold uppercase tracking-[0.18em] text-ash-300">
            KStrap
          </span>
        </div>
        <div className="flex items-center gap-2">
          {!native && (
            <Badge tone="warn" title="The Rust backend is not running. Metrics are unavailable rather than simulated.">
              Preview mode
            </Badge>
          )}
          <span className="font-mono text-2xs text-ash-400">v0.1.0</span>
        </div>
      </div>

      <div className="flex min-h-0 flex-1">
        <nav
          aria-label="Primary"
          className="flex w-[212px] shrink-0 flex-col gap-5 overflow-y-auto border-r border-charcoal-700/50 px-2.5 py-4"
        >
          {groups.map((group) => (
            <div key={group.title}>
              <p className="k-label mb-1.5 px-2 text-[0.625rem] text-ash-400/70">{group.title}</p>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        end={item.to === "/"}
                        className={({ isActive }) =>
                          cn(
                            "group relative flex items-center gap-2.5 rounded-lg px-2 py-[7px] text-[0.8125rem] transition-colors",
                            isActive
                              ? "bg-charcoal-600/70 font-medium text-white"
                              : "text-ash-300 hover:bg-charcoal-600/35 hover:text-white",
                          )
                        }
                      >
                        {({ isActive }) => (
                          <>
                            {/* Active marker is a bar, not a colour change alone. */}
                            <span
                              aria-hidden
                              className={cn(
                                "absolute left-0 top-1/2 h-4 w-[2px] -translate-y-1/2 rounded-r-full transition-opacity",
                                isActive ? "bg-ember-500 opacity-100" : "opacity-0",
                              )}
                            />
                            <Icon
                              className={cn(
                                "h-[18px] w-[18px] shrink-0",
                                isActive ? "text-ember-400" : "text-ash-400 group-hover:text-ash-200",
                              )}
                            />
                            {item.label}
                          </>
                        )}
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}

          <div className="mt-auto px-2">
            <div className="k-rule mb-3" />
            <p className="text-2xs leading-relaxed text-ash-400/80">
              Independent project. Not affiliated with Roblox Corporation.
            </p>
          </div>
        </nav>

        <main className="min-w-0 flex-1 overflow-y-auto">
          <div className="mx-auto max-w-[1180px] px-7 py-6">
            <div className="mb-5 flex items-baseline gap-2" aria-live="polite">
              <h1 className="text-[1.35rem] font-semibold leading-tight">
                {activeGroup?.items.find((i) => i.to === pathname)?.label ?? "KStrap"}
              </h1>
            </div>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}

export function PreviewNotice({ feature }: { feature: string }) {
  if (isNative()) return null;
  return (
    <div className="mb-4 flex items-start gap-2.5 rounded-xl2 border border-signal-warn/25 bg-signal-warn/[0.05] px-3.5 py-2.5">
      <IconAlert className="mt-px h-4 w-4 shrink-0 text-signal-warn" />
      <p className="text-2xs leading-relaxed text-ash-300">
        <span className="font-medium text-signal-warn">Preview build.</span> The native backend
        that provides {feature} is not running here, so every value below renders as unavailable
        rather than being simulated. Build and run the packaged desktop app for real data.
      </p>
    </div>
  );
}
