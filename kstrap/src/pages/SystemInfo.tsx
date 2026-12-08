import { Panel, PanelHeader } from "@/components/Panel";
import { Badge } from "@/components/Status";
import { ErrorState, LoadingState } from "@/components/States";
import { PreviewNotice } from "@/components/Shell";
import { useAsync } from "@/hooks/useAsync";
import { formatMb } from "@/lib/format";
import * as api from "@/services/api";

/**
 * System Information.
 *
 * Read-only. Every field is either measured or explicitly absent. The tier
 * recommendation shows its reasoning so the user can judge it rather than obey it.
 */
export function SystemInfo() {
  const hw = useAsync(api.hardwareSnapshot, []);

  return (
    <div className="space-y-4">
      <PreviewNotice feature="hardware detection" />

      {hw.loading ? (
        <Panel><LoadingState label="Querying hardware…" /></Panel>
      ) : hw.error ? (
        <Panel><ErrorState error={hw.error} onRetry={hw.reload} context="Hardware unavailable" /></Panel>
      ) : hw.data ? (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            <Panel>
              <PanelHeader title="Processor" />
              <dl className="space-y-2 text-xs">
                <Row label="Model" value={hw.data.cpu.brand} />
                <Row label="Cores" value={`${hw.data.cpu.physical_cores ?? "unknown"} physical / ${hw.data.cpu.logical_cores} logical`} />
                <Row label="Base clock" value={hw.data.cpu.base_mhz ? `${hw.data.cpu.base_mhz} MHz` : null} />
              </dl>
            </Panel>

            <Panel>
              <PanelHeader title="Memory" />
              <dl className="space-y-2 text-xs">
                <Row label="Installed" value={formatMb(hw.data.memory.total_mb)} />
                <Row label="Available" value={formatMb(hw.data.memory.available_mb)} />
              </dl>
            </Panel>

            <Panel>
              <PanelHeader title="Graphics" />
              {hw.data.gpus.length > 0 ? (
                <ul className="space-y-2 text-xs">
                  {hw.data.gpus.map((g) => (
                    <li key={g.name} className="space-y-1">
                      <p className="text-ash-200">{g.name}</p>
                      <p className="text-2xs text-ash-400">
                        VRAM: {g.vram_mb === null ? "not reported by the driver" : formatMb(g.vram_mb)}
                        {g.driver_version ? ` · driver ${g.driver_version}` : ""}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-ash-400">No GPU was reported by WMI.</p>
              )}
            </Panel>

            <Panel>
              <PanelHeader title="Operating system" />
              <dl className="space-y-2 text-xs">
                <Row label="Name" value={hw.data.os.name} />
                <Row label="Version" value={hw.data.os.version} />
                <Row label="Build" value={hw.data.os.build} />
                <Row label="Architecture" value={hw.data.os.architecture} />
              </dl>
            </Panel>
          </div>

          <Panel>
            <PanelHeader title="Storage" hint="Type is only reported when it can be determined; it is never guessed." />
            {hw.data.disks.length > 0 ? (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-charcoal-700/60 text-2xs uppercase tracking-wide text-ash-400">
                    <th className="pb-2 font-medium">Volume</th>
                    <th className="pb-2 font-medium">Type</th>
                    <th className="pb-2 text-right font-medium">Free</th>
                    <th className="pb-2 text-right font-medium">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-charcoal-700/40">
                  {hw.data.disks.map((d) => (
                    <tr key={d.mount}>
                      <td className="py-1.5 font-mono text-ash-200">{d.mount}</td>
                      <td className="py-1.5">
                        <Badge tone={d.kind === "ssd" ? "ok" : d.kind === "hdd" ? "warn" : "idle"}>{d.kind}</Badge>
                      </td>
                      <td className="py-1.5 text-right font-mono text-ash-300">{d.free_gb.toFixed(1)} GB</td>
                      <td className="py-1.5 text-right font-mono text-ash-300">{d.total_gb.toFixed(1)} GB</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="text-xs text-ash-400">No volumes reported.</p>
            )}
          </Panel>

          <Panel>
            <PanelHeader title="Recommendation" hint="Derived only from the values above. KStrap does not apply it automatically." />
            <div className="flex items-center gap-2">
              <Badge tone={hw.data.tier === "potato" ? "bad" : hw.data.tier === "low_end" ? "warn" : "ok"}>
                {hw.data.tier.replace("_", " ")}
              </Badge>
            </div>
            <ul className="mt-3 space-y-1">
              {hw.data.tier_reasons.map((r) => (
                <li key={r} className="flex gap-2 text-xs leading-relaxed text-ash-300">
                  <span aria-hidden className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-charcoal-400" />
                  {r}
                </li>
              ))}
              {hw.data.tier_reasons.length === 0 && (
                <li className="text-xs text-ash-400">No specific constraints were detected.</li>
              )}
            </ul>
          </Panel>
        </>
      ) : null}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-ash-400">{label}</dt>
      <dd className="text-right text-ash-200">{value ?? <span className="text-ash-400/70">unavailable</span>}</dd>
    </div>
  );
}
