import { useMemo, useState } from "react";
import { Panel, PanelHeader } from "@/components/Panel";
import { Button } from "@/components/Button";
import { Badge } from "@/components/Status";
import { ConfirmDialog } from "@/components/Dialog";
import { ErrorState, LoadingState } from "@/components/States";
import { useAsync } from "@/hooks/useAsync";
import * as api from "@/services/api";
import type { ProfileKind } from "@/types";

/**
 * Profiles.
 *
 * Shows the diff between two profiles before anything is applied, because "which
 * of these two should I pick" is the actual question a low-end user has.
 */
export function Profiles() {
  const profiles = useAsync(api.profilesList, []);
  const [activeKind, setActiveKind] = useState<ProfileKind>("balanced");
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);

  const current = useMemo(
    () => profiles.data?.find((p) => p.kind === activeKind) ?? null,
    [profiles.data, activeKind],
  );

  async function activate() {
    setBusy(true);
    setError(null);
    try {
      const res = await api.profilesActivate(activeKind);
      setNote(res.note);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
      setConfirm(false);
    }
  }

  return (
    <div className="space-y-4">
      <Panel>
        <PanelHeader
          title="Profiles"
          hint="A profile is a named bundle of changes plus a monitoring cadence. Activation is transactional: if any step fails, everything already applied is rolled back."
        />

        {profiles.loading ? (
          <LoadingState />
        ) : profiles.error ? (
          <ErrorState error={profiles.error} onRetry={profiles.reload} context="Profiles" />
        ) : profiles.data ? (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {profiles.data.map((p) => (
              <button
                key={p.kind}
                type="button"
                aria-pressed={p.kind === activeKind}
                onClick={() => setActiveKind(p.kind)}
                className={`rounded-lg border p-3 text-left transition-colors ${
                  p.kind === activeKind
                    ? "border-ember-500/45 bg-ember-500/[0.07]"
                    : "border-charcoal-600/60 bg-graphite-900/40 hover:border-charcoal-500"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-white">{p.name}</span>
                  {p.kind === activeKind && <Badge tone="accent">Selected</Badge>}
                </div>
                <p className="mt-1.5 text-2xs leading-relaxed text-ash-400">{p.summary}</p>
                <p className="mt-2 text-2xs text-ash-400/70">{p.actions.length} action(s)</p>
              </button>
            ))}
          </div>
        ) : null}
      </Panel>

      {current && (
        <Panel>
          <PanelHeader title={`${current.name} — exact changes`} hint="Everything this profile would do, including what it refuses to do." />
          <ul className="divide-y divide-charcoal-700/50">
            {current.actions.map((a) => (
              <li key={a.id} className="flex items-start justify-between gap-3 py-2">
                <div className="min-w-0">
                  <p className="text-xs text-ash-200">{a.label}</p>
                  <p className="mt-0.5 text-2xs leading-relaxed text-ash-400">
                    {a.permitted ? a.description : (a.refusal_reason ?? a.description)}
                  </p>
                </div>
                <Badge tone={a.permitted ? (a.enabled ? "ok" : "idle") : "bad"}>
                  {a.permitted ? (a.enabled ? "on" : "off") : "refused"}
                </Badge>
              </li>
            ))}
            {current.actions.length === 0 && (
              <li className="py-2 text-xs text-ash-400">No changes. Diagnostics only.</li>
            )}
          </ul>

          {note && (
            <p className="mt-3 rounded-lg border border-signal-warn/25 bg-signal-warn/[0.05] px-3 py-2 text-2xs leading-relaxed text-ash-300">
              {note}
            </p>
          )}
          {error ? <div className="mt-3"><ErrorState error={error} context="Activation failed" /></div> : null}

          <div className="mt-4 flex justify-end border-t border-charcoal-700/60 pt-4">
            <Button variant="primary" onClick={() => setConfirm(true)}>
              Activate {current.name}
            </Button>
          </div>
        </Panel>
      )}

      <ConfirmDialog
        open={confirm}
        title={`Activate ${current?.name}?`}
        confirmLabel="Activate"
        busy={busy}
        onCancel={() => setConfirm(false)}
        onConfirm={() => void activate()}
      >
        <p>
          {current?.actions.filter((a) => a.enabled && a.permitted).length ?? 0} action(s) will run.
          A snapshot is written first and can be restored at any time.
        </p>
      </ConfirmDialog>
    </div>
  );
}
