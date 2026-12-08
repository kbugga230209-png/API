import { useState } from "react";
import { Panel, PanelHeader } from "@/components/Panel";
import { Button } from "@/components/Button";
import { Badge, Status } from "@/components/Status";
import { useSettings } from "@/stores/settings";
import { isNative } from "@/services/api";

/**
 * Settings.
 *
 * Only settings that actually change behaviour are shown. Each is persisted locally
 * via the settings store. Items not implemented yet are shown as disabled with the
 * reason, never as working toggles.
 */
export function Settings() {
  const s = useSettings();
  const [saved, setSaved] = useState(false);

  return (
    <div className="space-y-4">
      <Panel>
        <PanelHeader title="Monitoring" hint="Controls how often KStrap samples the system while its window is open." />
        <div className="space-y-3">
          <Choice
            label="Monitoring cadence"
            value={s.cadence}
            onChange={(v) => {
              s.set("cadence", v as typeof s.cadence);
              setSaved(true);
            }}
            options={[
              { value: "efficient", label: "Efficient", detail: "3 s active / 15 s idle. Lowest overhead." },
              { value: "balanced", label: "Balanced", detail: "1 s active / 5 s idle. Default." },
              { value: "detailed", label: "Detailed", detail: "500 ms while Roblox is running. Highest overhead." },
            ]}
          />
          <p className="rounded-lg border border-charcoal-700/60 bg-graphite-900/40 px-3 py-2 text-2xs leading-relaxed text-ash-400">
            Monitoring stops entirely when the KStrap window is hidden or minimised, regardless of
            this setting. KStrap never runs a background service.
          </p>
        </div>
      </Panel>

      <Panel>
        <PanelHeader title="Reversibility" hint="Snapshots are taken automatically before any change outside KStrap's own folder." />
        <div className="space-y-2 text-xs">
          <label className="flex items-center justify-between gap-4 py-1">
            <span>
              <span className="block text-ash-200">Keep snapshots</span>
              <span className="text-2xs text-ash-400">Oldest are pruned beyond this count.</span>
            </span>
            <input
              type="number"
              min={1}
              max={50}
              value={s.snapshotRetention}
              onChange={(e) => {
                s.set("snapshotRetention", Number(e.target.value) || 20);
                setSaved(true);
              }}
              className="h-8 w-16 rounded-lg border border-charcoal-500/70 bg-graphite-900 px-2 text-right font-mono text-xs text-white"
            />
          </label>
          <p className="text-2xs text-ash-400">
            Restore a snapshot from Diagnostics → Snapshots. Restoring writes the recorded bytes back
            exactly.
          </p>
        </div>
      </Panel>

      <Panel>
        <PanelHeader title="Privacy" hint="KStrap has no telemetry endpoint, so these are structural facts rather than switches." />
        <ul className="space-y-2 text-xs">
          {[
            ["Data stored", "Local SQLite database and logs under %APPDATA%\\KStrap"],
            ["Sent anywhere", "Nothing, by default. Update checks are the only outbound request."],
            ["Crash reports", "Written locally and redacted. Never uploaded automatically."],
            ["Account data", "None. KStrap never handles Roblox credentials."],
          ].map(([k, v]) => (
            <li key={k} className="flex justify-between gap-4">
              <span className="shrink-0 text-ash-400">{k}</span>
              <span className="text-right text-ash-200">{v}</span>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel>
        <PanelHeader title="Application" />
        <div className="space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-ash-400">Backend</span>
            {isNative() ? (
              <Status tone="ok">Connected (native)</Status>
            ) : (
              <Status tone="warn">Not available (preview)</Status>
            )}
          </div>
          <div className="flex items-center justify-between">
            <span className="text-ash-400">Update channel</span>
            <Badge tone="idle">Unsigned development build</Badge>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-ash-400">Roblox affiliation</span>
            <span className="text-ash-200">None — independent project</span>
          </div>
        </div>
        <p className="mt-3 border-t border-charcoal-700/60 pt-3 text-2xs leading-relaxed text-ash-400">
          Signed updates are implemented in the codebase but not yet provisioned with a production
          key, so this build will refuse to claim it is signed.
        </p>
      </Panel>

      {saved && (
        <p className="text-2xs text-signal-ok" role="status">
          Settings saved locally.
        </p>
      )}
      <div className="flex justify-end">
        <Button variant="ghost" size="sm" onClick={() => { s.reset(); setSaved(true); }}>
          Reset to defaults
        </Button>
      </div>
    </div>
  );
}

function Choice<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; detail: string }[];
}) {
  return (
    <fieldset>
      <legend className="k-label mb-1.5">{label}</legend>
      <div role="radiogroup" aria-label={label} className="grid gap-2 sm:grid-cols-3">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={value === o.value}
            onClick={() => onChange(o.value)}
            className={`rounded-lg border p-2.5 text-left transition-colors ${
              value === o.value
                ? "border-ember-500/45 bg-ember-500/[0.07]"
                : "border-charcoal-600/60 bg-graphite-900/40 hover:border-charcoal-500"
            }`}
          >
            <span className="block text-xs font-medium text-white">{o.label}</span>
            <span className="mt-0.5 block text-2xs leading-relaxed text-ash-400">{o.detail}</span>
          </button>
        ))}
      </div>
    </fieldset>
  );
}
