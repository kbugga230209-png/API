import { useState } from "react";
import { Panel, PanelHeader } from "@/components/Panel";
import { Button } from "@/components/Button";
import { Badge, Status } from "@/components/Status";
import { ConfirmDialog } from "@/components/Dialog";
import { ErrorState, EmptyState, LoadingState } from "@/components/States";
import { PreviewNotice } from "@/components/Shell";
import { Tooltip } from "@/components/Tooltip";
import { IconShield } from "@/components/Icons";
import { useAsync } from "@/hooks/useAsync";
import * as api from "@/services/api";
import type { ModEntry } from "@/types";

/**
 * Mod Center.
 *
 * A mod is data plus files — never an executable and never a DLL. The catalogue is
 * bundled and version-pinned; KStrap does not fetch a remote mod list, so a
 * compromised catalogue host cannot push content at users.
 *
 * The `target` field is the safety-critical distinction:
 *   desktop_only   — purely cosmetic, nothing touches the Roblox install
 *   client_assets  — replaces asset files inside the version's content/ tree only
 */
export function Mods() {
  const mods = useAsync(api.modsList, []);
  const [pending, setPending] = useState<{ mod: ModEntry; install: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);

  async function run() {
    if (!pending) return;
    setBusy(true);
    setError(null);
    try {
      const res = pending.install
        ? await api.modsInstall(pending.mod.slug)
        : await api.modsUninstall(pending.mod.slug);
      setNote(`${pending.install ? "Install" : "Remove"} — ${pending.mod.name}: ${res.note}`);
      void mods.reload();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
      setPending(null);
    }
  }

  return (
    <div className="space-y-4">
      <PreviewNotice feature="mod installation and integrity verification" />

      <Panel>
        <div className="flex gap-3">
          <IconShield className="mt-0.5 h-4 w-4 shrink-0 text-signal-ok" />
          <div className="text-xs leading-relaxed">
            <p className="font-medium text-white">What KStrap will never install</p>
            <p className="mt-1 text-ash-300">
              No DLLs, no executables, no scripts, and nothing that loads into the Roblox process.
              Any manifest containing those file types is rejected outright by the installer, not
              merely flagged. Mods in this catalogue are cosmetic assets, UI themes, cursor packs
              and accessibility tweaks.
            </p>
          </div>
        </div>
      </Panel>

      {note && (
        <p className="rounded-lg border border-signal-ok/25 bg-signal-ok/[0.05] px-3 py-2 text-2xs text-ash-200">
          {note}
        </p>
      )}
      {error ? <ErrorState error={error} context="Mod operation failed" /> : null}

      <Panel>
        <PanelHeader
          title="Catalogue"
          hint="Bundled with this build and pinned by SHA-256. Each entry declares its source, licence and security assessment."
          action={
            <Button size="sm" variant="ghost" onClick={mods.reload} busy={mods.loading}>
              Refresh
            </Button>
          }
        />

        {mods.loading ? (
          <LoadingState label="Reading mod catalogue…" />
        ) : mods.error ? (
          <ErrorState error={mods.error} onRetry={mods.reload} context="Catalogue unavailable" />
        ) : mods.data && mods.data.length > 0 ? (
          <ul className="space-y-2.5">
            {mods.data.map((mod) => (
              <ModRow
                key={mod.slug}
                mod={mod}
                onAction={(install) => setPending({ mod, install })}
              />
            ))}
          </ul>
        ) : (
          <EmptyState
            title="No mods available"
            detail="This build ships with an empty catalogue. KStrap does not download mod lists from the network, so the catalogue only contains entries reviewed and bundled with a release."
          />
        )}
      </Panel>

      <ConfirmDialog
        open={pending !== null}
        title={pending ? (pending.install ? `Install ${pending.mod.name}?` : `Remove ${pending.mod.name}?`) : ""}
        confirmLabel={pending?.install ? "Install" : "Remove"}
        tone={pending?.install ? "primary" : "danger"}
        busy={busy}
        onCancel={() => setPending(null)}
        onConfirm={() => void run()}
      >
        {pending?.install ? (
          <>
            <p>
              KStrap will verify the SHA-256 of every file, snapshot anything it overwrites, then
              copy {pending.mod.file_count} file(s).
            </p>
            <p className="mt-2 text-ash-400">{pending.mod.install_hint}</p>
          </>
        ) : (
          <>
            <p>
              Files added by this mod are deleted and any originals it replaced are restored from
              the snapshot.
            </p>
            <p className="mt-2 text-ash-400">{pending?.mod.removal_hint}</p>
          </>
        )}
      </ConfirmDialog>
    </div>
  );
}

const kindLabel: Record<ModEntry["kind"], string> = {
  cosmetic: "Cosmetic",
  ui_theme: "UI theme",
  cursor_pack: "Cursor pack",
  accessibility: "Accessibility",
  screenshot: "Screenshot",
};

const statusTone = {
  available: "idle",
  installed: "ok",
  incompatible: "warn",
  blocked: "bad",
} as const;

function ModRow({ mod, onAction }: { mod: ModEntry; onAction: (install: boolean) => void }) {
  const blocked = mod.status === "blocked" || !mod.assessment.passes_policy;
  const installed = mod.status === "installed";

  return (
    <li className="rounded-lg border border-charcoal-600/60 bg-graphite-900/40 p-3.5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-sm font-medium text-white">{mod.name}</span>
            <Badge tone={statusTone[mod.status]}>{mod.status}</Badge>
            <Badge tone="idle">{kindLabel[mod.kind]}</Badge>
            <Tooltip
              content={
                mod.target === "client_assets"
                  ? "Writes asset files inside the Roblox version's content folder. Assets only — never code."
                  : "Stays inside KStrap's own data folder. The Roblox installation is not touched."
              }
            >
              <Badge tone={mod.target === "client_assets" ? "warn" : "ok"}>
                {mod.target === "client_assets" ? "client assets" : "desktop only"}
              </Badge>
            </Tooltip>
          </div>

          <p className="mt-1.5 text-xs leading-relaxed text-ash-300">{mod.description}</p>

          <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-2xs text-ash-400">
            <div className="flex gap-1">
              <dt>Author</dt>
              <dd className="text-ash-300">{mod.author}</dd>
            </div>
            <div className="flex gap-1">
              <dt>Version</dt>
              <dd className="font-mono text-ash-300">{mod.version}</dd>
            </div>
            <div className="flex gap-1">
              <dt>Licence</dt>
              <dd className="text-ash-300">{mod.license}</dd>
            </div>
            <div className="flex gap-1">
              <dt>Files</dt>
              <dd className="text-ash-300">{mod.file_count}</dd>
            </div>
          </dl>

          <p className="mt-1.5 font-mono text-2xs text-ash-400/80" title="SHA-256 of the mod bundle">
            sha256 {mod.sha256.slice(0, 24)}…
          </p>

          <div className="mt-2 rounded-md border border-charcoal-700/60 bg-graphite-950/60 px-2.5 py-1.5">
            <p className="text-2xs leading-relaxed text-ash-300">
              <span className="text-ash-400">Assessment: </span>
              {mod.assessment.summary}
            </p>
            {mod.assessment.risks.length > 0 && (
              <ul className="mt-1 space-y-0.5">
                {mod.assessment.risks.map((r) => (
                  <li key={r} className="text-2xs text-signal-warn/90">
                    · {r}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="shrink-0">
          {blocked ? (
            <Button size="sm" variant="ghost" disabled>
              Blocked
            </Button>
          ) : installed ? (
            <Button size="sm" variant="danger" onClick={() => onAction(false)}>
              Remove
            </Button>
          ) : (
            <Button
              size="sm"
              variant="secondary"
              disabled={mod.status === "incompatible"}
              onClick={() => onAction(true)}
            >
              {mod.status === "incompatible" ? "Incompatible" : "Install"}
            </Button>
          )}
        </div>
      </div>

      {mod.status === "incompatible" && (
        <p className="mt-2 border-t border-charcoal-700/50 pt-2 text-2xs text-signal-warn">
          {mod.compatibility}
        </p>
      )}
      {installed && (
        <p className="mt-2 border-t border-charcoal-700/50 pt-2 text-2xs text-ash-400">
          Installed. <Status tone="ok">Active</Status> · removal restores the original files.
        </p>
      )}
    </li>
  );
}
