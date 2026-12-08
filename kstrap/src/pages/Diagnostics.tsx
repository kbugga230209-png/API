import { useState } from "react";
import { Panel, PanelHeader } from "@/components/Panel";
import { Button } from "@/components/Button";
import { Badge } from "@/components/Status";
import { ErrorState, LoadingState } from "@/components/States";
import { PreviewNotice } from "@/components/Shell";
import { useAsync } from "@/hooks/useAsync";
import { ConfirmDialog } from "@/components/Dialog";
import * as api from "@/services/api";
import type { LogLevel } from "@/types";

const levelTone: Record<LogLevel, "idle" | "ok" | "warn" | "bad"> = {
  debug: "idle",
  info: "ok",
  warn: "warn",
  error: "bad",
};

/**
 * Diagnostics.
 *
 * The log viewer reads the same structured records Rust writes. Exporting produces
 * a redacted bundle the user can attach to a bug report; nothing is transmitted by
 * KStrap itself.
 */
export function Diagnostics() {
  const report = useAsync(api.diagnosticsReport, []);
  const [exporting, setExporting] = useState(false);
  const [exported, setExported] = useState<string | null>(null);
  const [exportError, setExportError] = useState<unknown>(null);
  const [level, setLevel] = useState<LogLevel | "all">("all");

  const records = (report.data?.records ?? []).filter((r) => level === "all" || r.level === level);

  async function doExport() {
    setExporting(true);
    setExportError(null);
    try {
      setExported(await api.diagnosticsExport());
    } catch (e) {
      setExportError(e);
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-4">
      <PreviewNotice feature="log reading and diagnostic export" />

      <Panel>
        <PanelHeader title="Build" hint="Quote these when reporting a problem." />
        {report.loading ? (
          <LoadingState />
        ) : report.data ? (
          <dl className="grid gap-2 text-xs sm:grid-cols-2">
            <Row label="Version" value={report.data.app_version} />
            <Row label="Build hash" value={report.data.build_hash} mono />
            <Row label="Platform" value={report.data.platform} />
            <Row label="Snapshots kept" value={String(report.data.snapshot_count)} />
            <div className="sm:col-span-2">
              <Row label="Database" value={report.data.db_path} mono />
            </div>
          </dl>
        ) : report.error ? (
          <ErrorState error={report.error} onRetry={report.reload} context="Build info unavailable" />
        ) : null}
      </Panel>

      <Panel>
        <PanelHeader
          title="Log"
          hint="Structured records. User-profile paths are redacted before being written."
          action={
            <div className="flex items-center gap-2">
              <select
                aria-label="Filter by level"
                value={level}
                onChange={(e) => setLevel(e.target.value as LogLevel | "all")}
                className="h-8 rounded-lg border border-charcoal-500/70 bg-graphite-900 px-2 text-2xs text-ash-200"
              >
                <option value="all">All levels</option>
                <option value="error">Error</option>
                <option value="warn">Warn</option>
                <option value="info">Info</option>
                <option value="debug">Debug</option>
              </select>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void doExport()}
                busy={exporting}
                disabled={!report.data}
              >
                Export bundle
              </Button>
            </div>
          }
        />

        {report.loading ? (
          <LoadingState label="Reading log…" />
        ) : report.error ? (
          <ErrorState error={report.error} onRetry={report.reload} context="Log unavailable" />
        ) : records.length > 0 ? (
          <div className="max-h-[26rem] overflow-y-auto rounded-lg border border-charcoal-700/60 bg-graphite-950/70">
            <table className="w-full text-left font-mono text-2xs">
              <tbody className="divide-y divide-charcoal-800/80">
                {records.map((r, i) => (
                  <tr key={`${r.at}-${i}`} className="align-top">
                    <td className="whitespace-nowrap px-2.5 py-1.5 text-ash-400/70">
                      {new Date(r.at).toLocaleTimeString()}
                    </td>
                    <td className="px-2 py-1.5">
                      <Badge tone={levelTone[r.level]}>{r.level}</Badge>
                    </td>
                    <td className="whitespace-nowrap px-2 py-1.5 text-ash-400">{r.target}</td>
                    <td className="px-2.5 py-1.5 text-ash-300">{r.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="py-3 text-xs text-ash-400">
            No records at this level. KStrap logs actions and errors, not keystrokes or file contents.
          </p>
        )}

        {exported && (
          <p className="mt-3 rounded-lg border border-signal-ok/25 bg-signal-ok/[0.05] px-3 py-2 text-2xs text-ash-200">
            Bundle written to <span className="font-mono">{exported}</span>. Review it before sharing —
            it contains file paths and version strings, but no credentials.
          </p>
        )}
        {exportError ? <div className="mt-3"><ErrorState error={exportError} context="Export failed" /></div> : null}
      </Panel>

      <SnapshotsPanel />
    </div>
  );
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-ash-400">{label}</dt>
      <dd className={`truncate text-right text-ash-200 ${mono ? "font-mono text-2xs" : ""}`} title={value}>
        {value}
      </dd>
    </div>
  );
}

/**
 * Snapshot list with restore. This is the user-facing half of the reversibility
 * contract: every change KStrap made outside its own folder can be undone here, and
 * a restore writes the recorded bytes back rather than regenerating the file.
 */
function SnapshotsPanel() {
  const snaps = useAsync(api.snapshotsList, []);
  const [pending, setPending] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);

  async function restore() {
    if (pending === null) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.restoreSnapshot(pending);
      setNote(res.note || "Snapshot restored.");
      void snaps.reload();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
      setPending(null);
    }
  }

  return (
    <Panel>
      <PanelHeader
        title="Snapshots"
        hint="Every change KStrap made outside its own data folder, with the original bytes kept so it can be undone exactly."
        action={
          <Button size="sm" variant="ghost" onClick={snaps.reload} busy={snaps.loading}>
            Refresh
          </Button>
        }
      />

      {snaps.loading ? (
        <LoadingState label="Reading snapshots…" />
      ) : snaps.error ? (
        <ErrorState error={snaps.error} onRetry={snaps.reload} context="Snapshots unavailable" />
      ) : snaps.data && snaps.data.length > 0 ? (
        <ul className="space-y-2">
          {snaps.data.map((s) => (
            <li
              key={s.id ?? s.created_at}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-charcoal-700/60 bg-graphite-900/30 px-3 py-2"
            >
              <div className="min-w-0">
                <p className="text-xs text-ash-200">{s.label}</p>
                <p className="font-mono text-2xs text-ash-400">
                  #{s.id} · {new Date(s.created_at).toLocaleString()} · {s.entries.length} file(s)
                </p>
              </div>
              <Button
                size="sm"
                variant="secondary"
                disabled={s.id === null || s.entries.length === 0}
                onClick={() => setPending(s.id)}
              >
                Restore
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-3 text-xs leading-relaxed text-ash-400">
          No snapshots yet. One is created automatically the first time KStrap changes a file
          outside its own folder.
        </p>
      )}

      {note && (
        <p className="mt-3 rounded-lg border border-signal-ok/25 bg-signal-ok/[0.05] px-3 py-2 text-2xs text-ash-200">
          {note}
        </p>
      )}
      {error ? <div className="mt-3"><ErrorState error={error} context="Restore failed" /></div> : null}

      <ConfirmDialog
        open={pending !== null}
        title="Restore this snapshot?"
        confirmLabel="Restore"
        tone="danger"
        busy={busy}
        onCancel={() => setPending(null)}
        onConfirm={() => void restore()}
      >
        <p>
          Every file recorded in this snapshot is written back to the bytes it had at that moment.
          Any change made since then to those files is discarded.
        </p>
      </ConfirmDialog>
    </Panel>
  );
}
