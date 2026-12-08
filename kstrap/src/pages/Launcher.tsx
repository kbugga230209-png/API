import { useState } from "react";
import { Panel, PanelHeader } from "@/components/Panel";
import { Button } from "@/components/Button";
import { Badge, Status } from "@/components/Status";
import { ErrorState, EmptyState, LoadingState } from "@/components/States";
import { PreviewNotice } from "@/components/Shell";
import { IconAlert, IconPlay } from "@/components/Icons";
import { useAsync } from "@/hooks/useAsync";
import { formatMb, formatDuration, timeAgo } from "@/lib/format";
import * as api from "@/services/api";
import type { HealthCheck, LaunchResult, RobloxInstall } from "@/types";

/**
 * Launcher.
 *
 * Detection enumerates every version directory but never modifies one. Launching
 * spawns the official executable with an argument vector; the exact argv is shown
 * back to the user so nothing is hidden.
 */
export function Launcher() {
  const installs = useAsync(api.launcherScan, []);
  const history = useAsync(() => api.launcherHistory(20), []);
  const [selected, setSelected] = useState<string | null>(null);
  const [result, setResult] = useState<LaunchResult | null>(null);
  const [launchError, setLaunchError] = useState<unknown>(null);
  const [busy, setBusy] = useState<"player" | "studio" | null>(null);

  const activeGuid = selected ?? installs.data?.[0]?.version_guid ?? null;

  async function launch(target: "player" | "studio") {
    if (!activeGuid) return;
    setBusy(target);
    setLaunchError(null);
    setResult(null);
    try {
      setResult(await api.launcherLaunch(activeGuid, target));
      void history.reload();
    } catch (e) {
      setLaunchError(e);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4">
      <PreviewNotice feature="Roblox installation detection and launching" />

      <Panel>
        <PanelHeader
          title="Installations"
          hint="Every Roblox version directory KStrap found. Detection is read-only."
          action={
            <Button size="sm" variant="ghost" onClick={installs.reload} busy={installs.loading}>
              Rescan
            </Button>
          }
        />

        {installs.loading ? (
          <LoadingState label="Scanning %LocalAppData%\\Roblox\\Versions…" />
        ) : installs.error ? (
          <ErrorState error={installs.error} onRetry={installs.reload} context="Detection failed" />
        ) : installs.data && installs.data.length > 0 ? (
          <ul className="space-y-2">
            {installs.data.map((install) => (
              <InstallRow
                key={install.version_guid}
                install={install}
                selected={install.version_guid === activeGuid}
                onSelect={() => setSelected(install.version_guid)}
              />
            ))}
          </ul>
        ) : (
          <EmptyState
            title="No Roblox installation found"
            detail="KStrap looked for version directories under %LocalAppData%\Roblox\Versions and in the registry. Install the official Roblox player from roblox.com, then rescan."
          />
        )}
      </Panel>

      {activeGuid && (
        <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
          <Panel>
            <PanelHeader title="Launch" hint="Starts the official executable. KStrap does not modify it." />
            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                size="lg"
                icon={<IconPlay className="h-4 w-4" />}
                busy={busy === "player"}
                disabled={busy !== null}
                onClick={() => void launch("player")}
              >
                Launch Player
              </Button>
              <Button
                variant="secondary"
                size="lg"
                busy={busy === "studio"}
                disabled={busy !== null}
                onClick={() => void launch("studio")}
              >
                Launch Studio
              </Button>
            </div>

            {result && (
              <div className="mt-4 rounded-lg border border-signal-ok/25 bg-signal-ok/[0.05] p-3">
                <Status tone="ok">Launched{result.pid ? ` · PID ${result.pid}` : ""}</Status>
                <dl className="mt-2 space-y-1 text-2xs">
                  <div className="flex gap-2">
                    <dt className="shrink-0 text-ash-400">Executable</dt>
                    <dd className="truncate font-mono text-ash-300">{result.exe}</dd>
                  </div>
                  <div className="flex gap-2">
                    <dt className="shrink-0 text-ash-400">Arguments</dt>
                    <dd className="break-all font-mono text-ash-300">
                      {result.args.length ? result.args.join(" ") : "(none)"}
                    </dd>
                  </div>
                </dl>
              </div>
            )}

            {launchError ? (
              <div className="mt-4">
                <ErrorState error={launchError} context="Launch failed" />
              </div>
            ) : null}

            <p className="mt-4 flex gap-1.5 text-2xs leading-relaxed text-ash-400">
              <IconAlert className="mt-px h-3.5 w-3.5 shrink-0 text-signal-warn" />
              KStrap cannot launch a game directly without a place URL. Open the game from the
              Roblox website as usual; KStrap will record the launch if it was started through the
              bootstrapper.
            </p>
          </Panel>

          <HealthPanel versionGuid={activeGuid} />
        </div>
      )}

      <Panel>
        <PanelHeader title="Launch history" hint="Local only. Stored in kstrap.db on this machine." />
        {history.loading ? (
          <LoadingState />
        ) : history.error ? (
          <ErrorState error={history.error} onRetry={history.reload} context="History unavailable" />
        ) : history.data && history.data.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-charcoal-700/60 text-2xs uppercase tracking-wide text-ash-400">
                  <th className="pb-2 font-medium">When</th>
                  <th className="pb-2 font-medium">Target</th>
                  <th className="pb-2 font-medium">Version</th>
                  <th className="pb-2 text-right font-medium">Duration</th>
                  <th className="pb-2 text-right font-medium">Exit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-charcoal-700/40">
                {history.data.map((h) => (
                  <tr key={h.id}>
                    <td className="py-2 text-ash-300">{timeAgo(h.started_at)}</td>
                    <td className="py-2 capitalize text-ash-200">{h.target}</td>
                    <td className="py-2 font-mono text-2xs text-ash-400">{h.version_guid}</td>
                    <td className="py-2 text-right font-mono text-ash-300">
                      {formatDuration(h.duration_ms)}
                    </td>
                    <td className="py-2 text-right font-mono text-ash-300">
                      {h.exit_code === null ? (
                        <span className="text-ash-400">running</span>
                      ) : h.exit_code === 0 ? (
                        <span className="text-signal-ok">0</span>
                      ) : (
                        <span className="text-signal-bad">{h.exit_code}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="py-3 text-xs text-ash-400">Nothing recorded yet.</p>
        )}
      </Panel>
    </div>
  );
}

function InstallRow({
  install,
  selected,
  onSelect,
}: {
  install: RobloxInstall;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        className={`w-full rounded-lg border p-3 text-left transition-colors ${
          selected
            ? "border-ember-500/40 bg-ember-500/[0.06]"
            : "border-charcoal-600/60 bg-graphite-900/40 hover:border-charcoal-500"
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate font-mono text-xs text-white">{install.version_guid}</p>
            <p className="mt-0.5 truncate text-2xs text-ash-400" title={install.install_dir}>
              {install.install_dir}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {install.file_version && (
              <Badge tone="idle" title="Version reported by the executable's file info">
                {install.file_version}
              </Badge>
            )}
            {install.player_exe ? <Badge tone="ok">Player</Badge> : <Badge tone="warn">No player</Badge>}
            {install.studio_exe && <Badge tone="ok">Studio</Badge>}
            {install.is_default_channel && <Badge tone="accent">Production</Badge>}
            {install.size_mb !== null && (
              <span className="k-num text-2xs text-ash-400">{formatMb(install.size_mb * 1024)}</span>
            )}
          </div>
        </div>
      </button>
    </li>
  );
}

const healthTone = { ok: "ok", warn: "warn", fail: "bad" } as const;

function HealthPanel({ versionGuid }: { versionGuid: string }) {
  const health = useAsync<HealthCheck[]>(() => api.launcherHealth(versionGuid), [versionGuid]);

  return (
    <Panel>
      <PanelHeader title="Installation health" hint="Read-only checks. Nothing here modifies the client." />
      {health.loading ? (
        <LoadingState label="Running health checks…" />
      ) : health.error ? (
        <ErrorState error={health.error} onRetry={health.reload} context="Health checks unavailable" />
      ) : health.data && health.data.length > 0 ? (
        <ul className="space-y-2.5">
          {health.data.map((c) => (
            <li key={c.id} className="flex items-start gap-2.5">
              <span className="mt-1.5">
                <Status tone={healthTone[c.status]}>
                  <span className="sr-only">{c.status}</span>
                </Status>
              </span>
              <div className="min-w-0">
                <p className="text-xs text-ash-200">{c.label}</p>
                <p className="text-2xs leading-relaxed text-ash-400">{c.detail}</p>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-ash-400">No checks were returned.</p>
      )}
    </Panel>
  );
}
