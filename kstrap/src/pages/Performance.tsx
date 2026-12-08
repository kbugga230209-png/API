import { useCallback, useMemo, useState } from "react";
import { Panel, PanelHeader } from "@/components/Panel";
import { Button } from "@/components/Button";
import { Meter } from "@/components/Meter";
import { MetricValue } from "@/components/MetricValue";
import { Badge, Status } from "@/components/Status";
import { ConfirmDialog } from "@/components/Dialog";
import { ErrorState, LoadingState } from "@/components/States";
import { PreviewNotice } from "@/components/Shell";
import { Tooltip } from "@/components/Tooltip";
import { IconInfo } from "@/components/Icons";
import { useAsync } from "@/hooks/useAsync";
import { useAdaptivePolling } from "@/hooks/useAdaptivePolling";
import { formatMb } from "@/lib/format";
import * as api from "@/services/api";
import type { OptimizationProfile, PerformanceSnapshot, ProfileKind } from "@/types";

const PROFILES: { kind: ProfileKind; name: string; blurb: string }[] = [
  { kind: "potato", name: "Potato Mode", blurb: "4 GB RAM, integrated graphics. Fewest background processes, lowest monitoring overhead." },
  { kind: "low_end", name: "Low-End Mode", blurb: "Older dual/quad-core systems. Reduces competing load without touching system services." },
  { kind: "balanced", name: "Balanced", blurb: "Default. Leaves Windows alone and only records diagnostics." },
  { kind: "quality", name: "Quality", blurb: "Accepts higher resource use. No destructive actions at all." },
];

/**
 * Performance.
 *
 * Profiles are declarative and reversible. Every action carries a `permitted` flag
 * computed in Rust by the safety guard; a refused action is rendered disabled with
 * its reason, and can never be force-enabled from the UI.
 */
export function Performance() {
  const [snap, setSnap] = useState<PerformanceSnapshot | null>(null);
  const [snapError, setSnapError] = useState<unknown>(null);
  const [kind, setKind] = useState<ProfileKind>("balanced");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [applying, setApplying] = useState(false);
  const [applyMsg, setApplyMsg] = useState<string | null>(null);
  const [applied, setApplied] = useState(false);

  const poll = useCallback(async () => {
    try {
      setSnap(await api.performanceSnapshot());
      setSnapError(null);
    } catch (e) {
      setSnapError(e);
    }
  }, []);

  useAdaptivePolling(poll, { enabled: true, activeMs: 1000, idleMs: 5000 });

  const profile = useAsync<OptimizationProfile>(() => api.performanceProfile(kind), [kind]);
  const enabledActions = useMemo(
    () => (profile.data?.actions ?? []).filter((a) => a.enabled && a.permitted).map((a) => a.id),
    [profile.data],
  );

  async function apply() {
    setApplying(true);
    setApplyMsg(null);
    try {
      const res = await api.performanceApply(kind, enabledActions);
      // Render the backend's own disclosure rather than a success message we invent.
      setApplyMsg(res.note);
      setApplied(res.executed);
    } catch (e) {
      setSnapError(e);
    } finally {
      setApplying(false);
      setConfirmOpen(false);
    }
  }

  return (
    <div className="space-y-4">
      <PreviewNotice feature="live process metrics and optimization profiles" />

      {/* ------------------------------------------------------- live metrics */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Panel>
          <p className="k-label mb-2">CPU total</p>
          {snap ? (
            <>
              <MetricValue value={snap.cpu_total_pct} unit="%" size="md" />
              <div className="mt-3"><Meter value={snap.cpu_total_pct} label="Load" showValue={false} /></div>
            </>
          ) : (
            <MetricValue value={null} unavailableReason="Performance sampler not available." />
          )}
        </Panel>

        <Panel>
          <p className="k-label mb-2">RAM available</p>
          {snap ? (
            <>
              <MetricValue value={snap.ram_available_mb} unit="MB" size="md" />
              <p className="mt-2 text-2xs text-ash-400">
                {formatMb(snap.ram_used_mb)} used of {formatMb(snap.ram_total_mb)}
              </p>
            </>
          ) : (
            <MetricValue value={null} unavailableReason="Performance sampler not available." />
          )}
        </Panel>

        <Panel>
          <p className="k-label mb-2">Roblox memory</p>
          {snap?.roblox ? (
            <>
              <MetricValue value={snap.roblox.memory_mb} unit="MB" size="md" />
              <p className="mt-2 flex items-center gap-1.5 text-2xs">
                <Status tone="ok">Running · PID {snap.roblox.pid}</Status>
              </p>
            </>
          ) : (
            <div className="py-1">
              <p className="text-sm text-ash-300">Not running</p>
              <p className="mt-1 text-2xs text-ash-400">
                {snap ? "No RobloxPlayerBeta process found." : "Requires the native sampler."}
              </p>
            </div>
          )}
        </Panel>

        <Panel>
          <p className="k-label mb-2">GPU utilisation</p>
          <MetricValue
            value={snap?.gpu?.utilization_pct ?? null}
            unit="%"
            size="md"
            unavailableReason="Read only when the GPU driver publishes engine counters. KStrap never estimates this figure."
          />
          <p className="mt-2 text-2xs text-ash-400">
            {snap?.gpu?.utilization_pct === null || snap?.gpu === null
              ? "Driver does not expose counters"
              : "From GPUEngine performance counters"}
          </p>
        </Panel>
      </div>

      {snapError ? <ErrorState error={snapError} onRetry={poll} context="Metrics" /> : null}

      {/* ----------------------------------------------------------- profiles */}
      <Panel>
        <PanelHeader
          title="Optimization profile"
          hint="Each profile lists exactly what it changes before you apply it. All changes are reversible from a snapshot."
        />

        <div role="radiogroup" aria-label="Optimization profile" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {PROFILES.map((p) => {
            const active = p.kind === kind;
            return (
              <button
                key={p.kind}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setKind(p.kind)}
                className={`rounded-lg border p-3 text-left transition-colors ${
                  active
                    ? "border-ember-500/45 bg-ember-500/[0.07]"
                    : "border-charcoal-600/60 bg-graphite-900/40 hover:border-charcoal-500"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-white">{p.name}</span>
                  {active && <Badge tone="accent">Selected</Badge>}
                </div>
                <p className="mt-1.5 text-2xs leading-relaxed text-ash-400">{p.blurb}</p>
              </button>
            );
          })}
        </div>

        <div className="mt-4">
          <p className="k-label mb-2">What this profile does</p>
          {profile.loading ? (
            <LoadingState label="Loading profile actions…" />
          ) : profile.error ? (
            <ErrorState error={profile.error} onRetry={profile.reload} context="Profile" />
          ) : profile.data ? (
            <ul className="space-y-1.5">
              {profile.data.actions.map((a) => (
                <li
                  key={a.id}
                  className={`flex items-start gap-3 rounded-lg border px-3 py-2 ${
                    a.permitted
                      ? "border-charcoal-700/60 bg-graphite-900/30"
                      : "border-charcoal-700/40 bg-graphite-900/20 opacity-70"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={a.enabled && a.permitted}
                    disabled={!a.permitted}
                    readOnly
                    aria-label={a.label}
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-ember-500"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-ash-200">{a.label}</span>
                      {!a.permitted && <Badge tone="bad">Refused</Badge>}
                    </div>
                    <p className="mt-0.5 text-2xs leading-relaxed text-ash-400">
                      {a.permitted ? a.description : (a.refusal_reason ?? a.description)}
                    </p>
                  </div>
                </li>
              ))}
              {profile.data.actions.length === 0 && (
                <li className="py-2 text-xs text-ash-400">
                  This profile changes nothing on your system. It only records diagnostics.
                </li>
              )}
            </ul>
          ) : null}
        </div>

        <div className="mt-4 flex items-center justify-between gap-3 border-t border-charcoal-700/60 pt-4">
          <Tooltip content="Actions run only for this profile, and a snapshot of the prior state is written before anything changes.">
            <span className="flex items-center gap-1.5 text-2xs text-ash-400">
              <IconInfo className="h-3.5 w-3.5" />
              {enabledActions.length} action{enabledActions.length === 1 ? "" : "s"} will apply
            </span>
          </Tooltip>
          <Button
            variant="primary"
            onClick={() => setConfirmOpen(true)}
            disabled={!profile.data || applying}
          >
            Apply profile
          </Button>
        </div>

        {applyMsg && (
          <p
            className={`mt-3 rounded-lg border px-3 py-2 text-2xs leading-relaxed ${
              applied
                ? "border-signal-ok/25 bg-signal-ok/[0.05] text-ash-200"
                : "border-signal-warn/25 bg-signal-warn/[0.05] text-ash-300"
            }`}
          >
            {applyMsg}
          </p>
        )}
      </Panel>

      {/* ------------------------------------------------- background processes */}
      <Panel>
        <PanelHeader
          title="Background load"
          hint="Top consumers by memory. KStrap lists them; it does not close them for you."
        />
        {snap && snap.top_background.length > 0 ? (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-charcoal-700/60 text-2xs uppercase tracking-wide text-ash-400">
                <th className="pb-2 font-medium">Process</th>
                <th className="pb-2 font-medium">PID</th>
                <th className="pb-2 text-right font-medium">Memory</th>
                <th className="pb-2 text-right font-medium">CPU</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-charcoal-700/40">
              {snap.top_background.map((p) => (
                <tr key={`${p.pid}-${p.name}`}>
                  <td className="py-1.5 text-ash-200">{p.name}</td>
                  <td className="py-1.5 font-mono text-2xs text-ash-400">{p.pid}</td>
                  <td className="py-1.5 text-right font-mono text-ash-300">{Math.round(p.memory_mb)} MB</td>
                  <td className="py-1.5 text-right font-mono text-ash-300">{p.cpu_pct.toFixed(1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="py-3 text-xs text-ash-400">
            {snap ? "No background processes reported." : "Requires the native sampler."}
          </p>
        )}
      </Panel>

      <ConfirmDialog
        open={confirmOpen}
        title={`Apply "${PROFILES.find((p) => p.kind === kind)?.name}"?`}
        confirmLabel="Apply"
        busy={applying}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => void apply()}
      >
        <p>
          {enabledActions.length} action{enabledActions.length === 1 ? "" : "s"} will run. A snapshot
          of the current state is written first, so you can restore it from Settings → Snapshots.
        </p>
        <p className="mt-2 text-ash-400">
          KStrap will not stop Windows services, Windows Defender or Security Center under any
          profile.
        </p>
      </ConfirmDialog>
    </div>
  );
}
