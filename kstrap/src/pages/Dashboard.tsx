import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { Panel, PanelHeader } from "@/components/Panel";
import { Button } from "@/components/Button";
import { MetricValue } from "@/components/MetricValue";
import { Meter } from "@/components/Meter";
import { Badge, Status } from "@/components/Status";
import { ErrorState, LoadingState, SkeletonBlock } from "@/components/States";
import { PreviewNotice } from "@/components/Shell";
import { IconPlay, IconRocket, IconShield } from "@/components/Icons";
import { useAsync } from "@/hooks/useAsync";
import { useAdaptivePolling } from "@/hooks/useAdaptivePolling";
import { formatMb, loadLevel, timeAgo } from "@/lib/format";
import * as api from "@/services/api";
import type { PerformanceSnapshot } from "@/types";

/**
 * Dashboard.
 *
 * Every number here originates from a Rust command. When the backend is absent the
 * cards render "Unavailable" with a reason — they never show a plausible fake.
 *
 * Polling ladder: 3s while visible and in use, 10s when idle, suspended entirely
 * when the window is hidden. Stops when Roblox is not monitored and the page is left.
 */
export function Dashboard() {
  const hardware = useAsync(api.hardwareSnapshot, []);
  const installs = useAsync(api.launcherScan, []);
  const history = useAsync(() => api.launcherHistory(5), []);

  const [metrics, setMetrics] = useState<PerformanceSnapshot | null>(null);
  const [metricsError, setMetricsError] = useState<unknown>(null);

  const poll = useCallback(async () => {
    try {
      setMetrics(await api.performanceSnapshot());
      setMetricsError(null);
    } catch (e) {
      setMetricsError(e);
    }
  }, []);

  useAdaptivePolling(poll, {
    enabled: true,
    activeMs: metrics?.roblox ? 1000 : 3000,
    idleMs: 10_000,
  });

  const primary = installs.data?.[0] ?? null;
  const anyInstalled = (installs.data?.length ?? 0) > 0;

  return (
    <div className="space-y-4">
      <PreviewNotice feature="hardware readings, Roblox detection and live performance metrics" />

      {/* ---------------------------------------------------------- hero */}
      <Panel className="relative overflow-hidden !p-0">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(680px_240px_at_12%_0%,rgba(224,25,42,0.10),transparent_70%)]"
        />
        <div className="relative flex flex-col gap-6 p-6 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0">
            <div className="mb-2 flex items-center gap-2">
              {installs.loading ? (
                <Badge tone="idle">Scanning…</Badge>
              ) : anyInstalled ? (
                <Status tone="ok">Roblox detected</Status>
              ) : installs.error ? (
                <Status tone="idle">Detection unavailable</Status>
              ) : (
                <Status tone="warn">Roblox not found</Status>
              )}
            </div>

            <h2 className="text-[1.45rem] font-semibold leading-tight text-white">
              {installs.loading
                ? "Looking for your Roblox installation"
                : anyInstalled
                  ? "Ready to launch"
                  : "Roblox was not found on this PC"}
            </h2>

            <p className="mt-1.5 max-w-lg text-xs leading-relaxed text-ash-400">
              {installs.error
                ? "KStrap could not query the local Roblox installation. The launcher page explains what it needs."
                : anyInstalled && primary
                  ? `Version ${primary.version_guid}${
                      primary.file_version ? ` · client ${primary.file_version}` : ""
                    }${primary.size_mb ? ` · ${primary.size_mb.toFixed(0)} MB` : ""}`
                  : "Install Roblox from roblox.com, then reopen KStrap. KStrap never downloads or patches the Roblox client itself."}
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              <Button
                variant="primary"
                size="lg"
                icon={<IconPlay className="h-4 w-4" />}
                disabled={!primary}
                onClick={() => {
                  if (primary) void api.launcherLaunch(primary.version_guid, "player");
                }}
              >
                Launch Roblox
              </Button>
              {/* A link, not a nested interactive element: keeps semantics and tab order correct. */}
              <Link
                to="/launcher"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-charcoal-500/60 bg-charcoal-600/70 px-6 text-[0.95rem] font-semibold text-white transition-colors hover:bg-charcoal-500 focus-visible:ring-2 focus-visible:ring-ember-400/70"
              >
                <IconRocket className="h-4 w-4" />
                Launcher options
              </Link>
            </div>
          </div>

          {/* Hardware identity sits in the hero: it is the context for every recommendation. */}
          <div className="shrink-0 rounded-xl2 border border-charcoal-600/60 bg-graphite-900/70 p-4 md:w-[290px]">
            <p className="k-label mb-2.5">This machine</p>
            {hardware.loading ? (
              <div className="space-y-2">
                <SkeletonBlock className="h-3 w-3/4" />
                <SkeletonBlock className="h-3 w-1/2" />
                <SkeletonBlock className="h-3 w-2/3" />
              </div>
            ) : hardware.data ? (
              <dl className="space-y-1.5 text-xs">
                <div className="flex justify-between gap-3">
                  <dt className="text-ash-400">CPU</dt>
                  <dd className="truncate text-right text-ash-200" title={hardware.data.cpu.brand}>
                    {hardware.data.cpu.brand}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-ash-400">Cores</dt>
                  <dd className="k-num text-ash-200">
                    {hardware.data.cpu.physical_cores ?? "?"}c / {hardware.data.cpu.logical_cores}t
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-ash-400">RAM</dt>
                  <dd className="k-num text-ash-200">{formatMb(hardware.data.memory.total_mb)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-ash-400">GPU</dt>
                  <dd
                    className="max-w-[160px] truncate text-right text-ash-200"
                    title={hardware.data.gpus[0]?.name ?? "None detected"}
                  >
                    {hardware.data.gpus[0]?.name ?? "None detected"}
                  </dd>
                </div>
                <div className="mt-2 flex items-center justify-between border-t border-charcoal-700/60 pt-2">
                  <dt className="text-ash-400">Tier</dt>
                  <dd>
                    <Badge tone={tierTone(hardware.data.tier)}>{tierLabel(hardware.data.tier)}</Badge>
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="text-2xs leading-relaxed text-ash-400">
                Hardware could not be read. {hardware.error instanceof Error ? hardware.error.message : ""}
              </p>
            )}
          </div>
        </div>
      </Panel>

      {/* ------------------------------------------------------- metrics */}
      <div className="grid gap-4 md:grid-cols-3">
        <Panel>
          <PanelHeader title="CPU" hint="System-wide utilisation, sampled on demand." />
          {metricsError && !metrics ? (
            <ErrorState error={metricsError} onRetry={poll} context="CPU metrics unavailable" />
          ) : metrics ? (
            <>
              <MetricValue value={metrics.cpu_total_pct} unit="%" precision={0} size="lg" />
              <div className="mt-3">
                <Meter value={metrics.cpu_total_pct} label="Load" showValue={false} />
              </div>
              <p className="mt-2 text-2xs text-ash-400">
                {loadLevel(metrics.cpu_total_pct) === "bad"
                  ? "Sustained high load will cost frames in Roblox."
                  : "Sampled just now."}
              </p>
            </>
          ) : (
            <MetricValue
              value={null}
              size="lg"
              unavailableReason="The native performance sampler is not running in this environment."
            />
          )}
        </Panel>

        <Panel>
          <PanelHeader title="Memory" hint="Used of total physical RAM." />
          {metrics ? (
            <>
              <div className="flex items-baseline gap-1.5">
                <MetricValue value={metrics.ram_used_mb / 1024} precision={2} unit="GB" size="lg" />
                <span className="text-sm text-ash-400">/ {(metrics.ram_total_mb / 1024).toFixed(1)} GB</span>
              </div>
              <div className="mt-3">
                <Meter
                  value={(metrics.ram_used_mb / Math.max(1, metrics.ram_total_mb)) * 100}
                  label="In use"
                  showValue={false}
                />
              </div>
              <p className="mt-2 text-2xs text-ash-400">
                {metrics.ram_available_mb} MB available
                {metrics.roblox ? ` · Roblox ${Math.round(metrics.roblox.memory_mb)} MB` : ""}
              </p>
            </>
          ) : (
            <MetricValue
              value={null}
              size="lg"
              unavailableReason="Memory sampling requires the native backend."
            />
          )}
        </Panel>

        <Panel>
          <PanelHeader title="Graphics" hint="Utilisation is read only where the driver exposes it." />
          {metrics?.gpu ? (
            <>
              <MetricValue
                value={metrics.gpu.utilization_pct}
                unit="%"
                size="lg"
                unavailableReason="This GPU driver does not publish engine utilisation counters. KStrap will not estimate it."
              />
              <div className="mt-3">
                <Meter
                  value={metrics.gpu.utilization_pct}
                  label="GPU load"
                  showValue={false}
                />
              </div>
              <p className="mt-2 text-2xs text-ash-400">
                VRAM: {metrics.gpu.dedicated_mb === null ? "shared / unavailable" : `${metrics.gpu.dedicated_mb} MB`}
              </p>
            </>
          ) : (
            <MetricValue
              value={null}
              size="lg"
              unavailableReason="GPU counters are not available in this environment."
            />
          )}
        </Panel>
      </div>

      {/* ------------------------------------------- network, activity, safety */}
      <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
        <Panel>
          <PanelHeader
            title="Recent activity"
            hint="Launches recorded in the local database."
            action={
              <Link to="/launcher" className="text-2xs text-ash-400 hover:text-white">
                View all
              </Link>
            }
          />
          {history.loading ? (
            <LoadingState />
          ) : history.error ? (
            <ErrorState error={history.error} onRetry={history.reload} context="History unavailable" />
          ) : history.data && history.data.length > 0 ? (
            <ul className="divide-y divide-charcoal-700/50">
              {history.data.map((h) => (
                <li key={h.id} className="flex items-center justify-between gap-3 py-2 first:pt-0">
                  <div className="min-w-0">
                    <p className="truncate text-xs text-ash-200">
                      {h.target === "studio" ? "Roblox Studio" : "Roblox Player"}
                    </p>
                    <p className="font-mono text-2xs text-ash-400">{h.version_guid}</p>
                  </div>
                  <span className="shrink-0 text-2xs text-ash-400">{timeAgo(h.started_at)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-4 text-xs text-ash-400">
              No launches recorded yet. History is created the first time you launch Roblox
              through KStrap.
            </p>
          )}
        </Panel>

        <Panel>
          <PanelHeader title="Safety posture" hint="What KStrap will and will not touch." />
          <ul className="space-y-2.5 text-xs leading-relaxed">
            {[
              "Never injects into, patches or reads the memory of the Roblox client.",
              "Only writes FastFlags on Roblox's official allowlist; everything else is refused.",
              "Never disables Defender, Security Center or Windows services.",
              "Every change to a file outside KStrap's data folder is snapshotted first.",
            ].map((t) => (
              <li key={t} className="flex gap-2">
                <IconShield className="mt-px h-3.5 w-3.5 shrink-0 text-signal-ok" />
                <span className="text-ash-300">{t}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 border-t border-charcoal-700/60 pt-3">
            <Link to="/settings" className="text-2xs text-ash-400 hover:text-white">
              Full security model →
            </Link>
          </div>
        </Panel>
      </div>
    </div>
  );
}

function tierLabel(tier: string): string {
  return { potato: "Potato", low_end: "Low-end", balanced: "Balanced", quality: "Quality" }[tier] ?? tier;
}

function tierTone(tier: string): "bad" | "warn" | "ok" | "accent" {
  return tier === "potato" ? "bad" : tier === "low_end" ? "warn" : tier === "balanced" ? "ok" : "accent";
}
