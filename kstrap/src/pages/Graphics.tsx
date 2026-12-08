import { useMemo, useState } from "react";
import { Panel, PanelHeader } from "@/components/Panel";
import { Button } from "@/components/Button";
import { Badge } from "@/components/Status";
import { ConfirmDialog } from "@/components/Dialog";
import { ErrorState, LoadingState } from "@/components/States";
import { PreviewNotice } from "@/components/Shell";
import { Tooltip } from "@/components/Tooltip";
import { IconInfo } from "@/components/Icons";
import { useAsync } from "@/hooks/useAsync";
import * as api from "@/services/api";
import type { GraphicsSetting } from "@/types";

/**
 * Graphics Studio.
 *
 * Three confidence levels are shown explicitly and never blurred:
 *   verified   — the mechanism is confirmed to affect the current client
 *   advisory   — the mechanism is officially supported but its effect on *this*
 *                build has not been independently confirmed by KStrap
 *   unverified — the ecosystem has not established which property controls it;
 *                no control is offered at all
 *
 * The frame-rate control writes GlobalBasicSettings_13.xml (not a FastFlag), because
 * DFIntTaskSchedulerTargetFps is not on Roblox's allowlist as of 2025-09-29.
 */
export function Graphics() {
  const state = useAsync(api.graphicsRead, []);
  const [patch, setPatch] = useState<Record<string, string>>({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [applying, setApplying] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);

  const dirty = Object.keys(patch).length > 0;
  const grouped = useMemo(() => {
    const out: Record<string, GraphicsSetting[]> = {};
    for (const s of state.data?.settings ?? []) (out[s.group] ??= []).push(s);
    return out;
  }, [state.data]);

  async function apply() {
    setApplying(true);
    setError(null);
    try {
      const res = await api.graphicsApply(patch);
      setMessage(
        res.note + (res.snapshot_id ? ` Snapshot #${res.snapshot_id} saved.` : ""),
      );
      setPatch({});
      void state.reload();
    } catch (e) {
      setError(e);
    } finally {
      setApplying(false);
      setConfirmOpen(false);
    }
  }

  return (
    <div className="space-y-4">
      <PreviewNotice feature="configuration file reading and writing" />

      {/* ------------------------------------------------- allowlist disclosure */}
      <Panel className="border-signal-warn/25 bg-signal-warn/[0.03]">
        <div className="flex gap-3">
          <IconInfo className="mt-0.5 h-4 w-4 shrink-0 text-signal-warn" />
          <div className="min-w-0 text-xs leading-relaxed">
            <p className="font-medium text-white">
              Roblox restricts which FastFlags take effect
            </p>
            <p className="mt-1 text-ash-300">
              Since 29 September 2025, the client ignores anything in{" "}
              <code className="rounded bg-charcoal-700/70 px-1 font-mono text-2xs">
                ClientAppSettings.json
              </code>{" "}
              that is not on Roblox's allowlist. That list does not include{" "}
              <code className="rounded bg-charcoal-700/70 px-1 font-mono text-2xs">
                DFIntTaskSchedulerTargetFps
              </code>
              , so the old "unlock FPS" flag no longer works. Frame rate is controlled through
              Roblox's own settings file instead.
            </p>
            <p className="mt-1.5 text-2xs text-ash-400">
              KStrap can only write allowlisted flags, and it refuses everything else rather than
              saving a setting that would silently do nothing.
              {state.data && ` Allowlist last verified ${state.data.allowlist_verified_on}.`}
            </p>
          </div>
        </div>
      </Panel>

      {state.data?.warnings.map((w) => (
        <p key={w} className="rounded-lg border border-signal-warn/20 bg-signal-warn/[0.04] px-3 py-2 text-2xs text-ash-300">
          {w}
        </p>
      ))}

      <Panel>
        <PanelHeader
          title="Frame rate"
          hint="Written to GlobalBasicSettings_13.xml. Roblox reads this property directly, and the allowlist does not apply to it."
          action={
            state.data ? (
              state.data.global_settings_found ? (
                <Badge tone="ok">Settings file found</Badge>
              ) : (
                <Badge tone="warn">Settings file missing</Badge>
              )
            ) : undefined
          }
        />

        {state.loading ? (
          <LoadingState label="Reading GlobalBasicSettings_13.xml…" />
        ) : state.error ? (
          <ErrorState error={state.error} onRetry={state.reload} context="Could not read graphics configuration" />
        ) : state.data ? (
          <>
            <div className="flex flex-wrap items-end gap-4">
              <div>
                <label htmlFor="fps" className="k-label mb-1.5 block">
                  Frame rate cap
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="fps"
                    type="number"
                    min={30}
                    max={240}
                    step={1}
                    placeholder={state.data.framerate_cap?.toString() ?? "not set"}
                    onChange={(e) => {
                      const v = e.target.value;
                      setPatch((p) => {
                        const next = { ...p };
                        if (v === "") delete next.framerate_cap;
                        else next.framerate_cap = v;
                        return next;
                      });
                    }}
                    className="h-9 w-24 rounded-lg border border-charcoal-500/70 bg-graphite-900 px-2.5 font-mono text-sm text-white placeholder:text-ash-400/60"
                  />
                  <span className="text-2xs text-ash-400">fps (30–240)</span>
                </div>
              </div>

              <div className="flex items-center gap-2 pb-1.5">
                <Badge tone="accent" title="Officially supported mechanism; effect on your exact client build is not independently verified by KStrap.">
                  Advisory
                </Badge>
                <Tooltip content="A real client was observed with this value at 240. Roblox may clamp lower regardless of what is written, so treat the number as a request rather than a guarantee.">
                  <span className="cursor-help text-2xs text-ash-400 underline decoration-dotted">
                    why advisory?
                  </span>
                </Tooltip>
              </div>
            </div>

            <label className="mt-4 flex items-start gap-2.5">
              <input
                type="checkbox"
                className="mt-0.5 h-3.5 w-3.5 accent-ember-500"
                checked={
                  patch.performance_stats_visible !== undefined
                    ? patch.performance_stats_visible === "true"
                    : (state.data.performance_stats_visible ?? false)
                }
                onChange={(e) =>
                  setPatch((p) => ({ ...p, performance_stats_visible: String(e.target.checked) }))
                }
              />
              <span>
                <span className="block text-xs text-ash-200">
                  Enable Roblox's performance overlay (Shift+F5)
                </span>
                <span className="mt-0.5 block text-2xs leading-relaxed text-ash-400">
                  This is the only way to see your true ping and FPS: the client measures them
                  itself. KStrap cannot measure them from outside the process.
                </span>
              </span>
            </label>

            <p className="mt-4 rounded-lg border border-charcoal-700/60 bg-graphite-900/40 px-3 py-2 text-2xs leading-relaxed text-ash-400">
              <span className="text-ash-300">Not offered, deliberately:</span> graphics quality
              level. Two competing properties exist
              (<code className="font-mono">GraphicsQualityLevel</code> and{" "}
              <code className="font-mono">SavedQualityLevel</code>) and which one your client treats
              as authoritative has not been established. Writing the wrong one is a silent no-op, so
              KStrap shows no control rather than a control that might do nothing.
            </p>
          </>
        ) : null}
      </Panel>

      {/* ------------------------------------------------------- allowlisted flags */}
      <Panel>
        <PanelHeader
          title="Allowlisted client settings"
          hint="Only flags on Roblox's published allowlist can be written. Studio-only flags are marked, because Studio is exempt from the allowlist."
        />
        {state.loading ? (
          <LoadingState />
        ) : state.data && Object.keys(grouped).length > 0 ? (
          <div className="space-y-5">
            {Object.entries(grouped).map(([group, settings]) => (
              <div key={group}>
                <p className="k-label mb-2">{group}</p>
                <ul className="space-y-1.5">
                  {settings.map((s) => (
                    <SettingRow
                      key={s.id}
                      setting={s}
                      current={patch[s.id] ?? s.current_value}
                      onChange={(v) => setPatch((p) => ({ ...p, [s.id]: v }))}
                    />
                  ))}
                </ul>
              </div>
            ))}
          </div>
        ) : (
          <p className="py-3 text-xs text-ash-400">No allowlisted settings were returned.</p>
        )}

        {error ? <div className="mt-3"><ErrorState error={error} context="Write failed" /></div> : null}
        {message && (
          <p className="mt-3 rounded-lg border border-signal-ok/25 bg-signal-ok/[0.05] px-3 py-2 text-2xs text-ash-200">
            {message}
          </p>
        )}

        <div className="mt-4 flex items-center justify-between border-t border-charcoal-700/60 pt-4">
          <span className="text-2xs text-ash-400">
            {dirty ? `${Object.keys(patch).length} unsaved change(s)` : "No pending changes"}
          </span>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" disabled={!dirty} onClick={() => setPatch({})}>
              Discard
            </Button>
            <Button variant="primary" size="sm" disabled={!dirty} onClick={() => setConfirmOpen(true)}>
              Save to client
            </Button>
          </div>
        </div>
      </Panel>

      <ConfirmDialog
        open={confirmOpen}
        title="Write these settings?"
        confirmLabel="Write"
        busy={applying}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => void apply()}
      >
        <p>
          KStrap will write only the {Object.keys(patch).length} listed value(s). A byte-for-byte
          snapshot of the affected file is taken first and can be restored from Settings →
          Snapshots.
        </p>
        <p className="mt-2 text-ash-400">
          Restart Roblox for the change to take effect. KStrap never edits the client executable.
        </p>
      </ConfirmDialog>
    </div>
  );
}

const confidenceTone = { verified: "ok", advisory: "warn", unverified: "idle" } as const;

function SettingRow({
  setting,
  current,
  onChange,
}: {
  setting: GraphicsSetting;
  current: string | null;
  onChange: (v: string) => void;
}) {
  const disabled = setting.options.length === 0;

  return (
    <li className="flex items-start justify-between gap-4 rounded-lg border border-charcoal-700/60 bg-graphite-900/30 px-3 py-2">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-ash-200">{setting.label}</span>
          <Badge tone={confidenceTone[setting.confidence]}>{setting.confidence}</Badge>
        </div>
        <p className="mt-0.5 text-2xs leading-relaxed text-ash-400">{setting.explanation}</p>
      </div>

      <div className="shrink-0">
        {disabled ? (
          <Tooltip content="No verified values exist for this setting, so KStrap offers no control.">
            <span className="cursor-help text-2xs text-ash-400">no control</span>
          </Tooltip>
        ) : (
          <select
            aria-label={setting.label}
            value={current ?? ""}
            onChange={(e) => onChange(e.target.value)}
            className="h-8 rounded-lg border border-charcoal-500/70 bg-graphite-900 px-2 text-2xs text-ash-200"
          >
            <option value="">Default</option>
            {setting.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        )}
      </div>
    </li>
  );
}
