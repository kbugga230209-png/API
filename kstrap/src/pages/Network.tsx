import { useState } from "react";
import { Panel, PanelHeader } from "@/components/Panel";
import { Button } from "@/components/Button";
import { Badge, Status } from "@/components/Status";
import { ErrorState, LoadingState } from "@/components/States";
import { PreviewNotice } from "@/components/Shell";
import { Tooltip } from "@/components/Tooltip";
import { IconInfo } from "@/components/Icons";
import { jitterLevel } from "@/lib/format";
import * as api from "@/services/api";
import type { LayerResult, NetworkReport } from "@/types";

/**
 * Network Lab.
 *
 * The central design constraint: Roblox game servers drop ICMP and expose no
 * listening TCP port, so their latency CANNOT be measured from outside the client.
 * Rather than invent a number, KStrap reports the Roblox-server layer as
 * "not measurable" and points at the client's own overlay, which measures it
 * correctly because it measures it from inside.
 *
 * Three layers are kept visually distinct because they answer different questions.
 */
export function Network() {
  const [report, setReport] = useState<NetworkReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function diagnose() {
    setBusy(true);
    setError(null);
    try {
      setReport(await api.networkDiagnose());
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <PreviewNotice feature="network probing" />

      <Panel className="border-signal-warn/25 bg-signal-warn/[0.03]">
        <div className="flex gap-3">
          <IconInfo className="mt-0.5 h-4 w-4 shrink-0 text-signal-warn" />
          <div className="text-xs leading-relaxed">
            <p className="font-medium text-white">Why KStrap does not show a "Roblox ping"</p>
            <p className="mt-1 text-ash-300">
              Roblox datacenters discard ICMP echo requests and do not expose a listening TCP port.
              Any tool that displays a ping for a Roblox server is either pinging something else or
              guessing. KStrap measures what it can — your gateway and your internet path — and
              tells you to read the true in-game figure from Roblox's own overlay (Shift+F5), which
              the client measures internally.
            </p>
          </div>
        </div>
      </Panel>

      <Panel>
        <PanelHeader
          title="Connection diagnostics"
          hint="Runs a bounded number of probes against fixed endpoints. Nothing is sent anywhere except those probes."
          action={
            <Button variant="primary" size="sm" onClick={() => void diagnose()} busy={busy}>
              Run diagnostics
            </Button>
          }
        />

        {error ? (
          <ErrorState error={error} onRetry={diagnose} context="Diagnostics failed" />
        ) : busy ? (
          <LoadingState label="Probing gateway and internet endpoints…" />
        ) : report ? (
          <div className="space-y-5">
            <div>
              <p className="k-label mb-2">Adapters</p>
              <ul className="space-y-1.5">
                {report.adapters.map((a) => (
                  <li
                    key={a.name}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-charcoal-700/60 bg-graphite-900/30 px-3 py-2"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-ash-200">{a.name}</span>
                      <Badge tone={a.kind === "ethernet" ? "ok" : a.kind === "wifi" ? "warn" : "idle"}>
                        {a.kind}
                      </Badge>
                    </div>
                    <div className="flex gap-3 font-mono text-2xs text-ash-400">
                      {a.ipv4 && <span>{a.ipv4}</span>}
                      {a.gateway && <span>gw {a.gateway}</span>}
                      {a.link_speed_mbps && <span>{a.link_speed_mbps} Mbps</span>}
                    </div>
                  </li>
                ))}
                {report.adapters.length === 0 && (
                  <li className="text-xs text-ash-400">No adapters were reported.</li>
                )}
              </ul>
            </div>

            <div>
              <p className="k-label mb-2">Latency by layer</p>
              <div className="grid gap-2 md:grid-cols-3">
                {report.layers.map((l) => (
                  <LayerCard key={l.layer} layer={l} />
                ))}
              </div>
            </div>

            <div>
              <p className="k-label mb-2">DNS resolution</p>
              <ul className="space-y-1">
                {report.dns.map((d) => (
                  <li
                    key={`${d.resolver}-${d.name}`}
                    className="flex items-center justify-between gap-3 rounded-md border border-charcoal-700/50 px-2.5 py-1.5"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <Status tone={d.resolved ? "ok" : "bad"}>
                        {d.resolved ? "resolved" : "failed"}
                      </Status>
                      <span className="truncate text-xs text-ash-300">{d.name}</span>
                    </div>
                    <span className="shrink-0 font-mono text-2xs text-ash-400">
                      {d.ms === null ? "—" : `${d.ms} ms`}
                    </span>
                  </li>
                ))}
                {report.dns.length === 0 && (
                  <li className="text-xs text-ash-400">No DNS results were returned.</li>
                )}
              </ul>
            </div>

            {report.recommendations.length > 0 && (
              <div>
                <p className="k-label mb-2">Recommendations</p>
                <ul className="space-y-1.5">
                  {report.recommendations.map((r) => (
                    <li key={r} className="flex gap-2 text-xs leading-relaxed text-ash-300">
                      <span aria-hidden className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-ember-400" />
                      {r}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : (
          <p className="py-3 text-xs leading-relaxed text-ash-400">
            Diagnostics have not run yet. They take a few seconds and make a small, fixed number of
            probes — no bandwidth is consumed and no traceroute is performed.
          </p>
        )}
      </Panel>

      <Panel quiet>
        <p className="k-label mb-2">What each layer actually proves</p>
        <dl className="space-y-2 text-xs leading-relaxed">
          <div>
            <dt className="text-ash-200">Gateway</dt>
            <dd className="text-ash-400">
              Health of your local network and router only. High gateway latency means the problem is
              in your home, not on the internet.
            </dd>
          </div>
          <div>
            <dt className="text-ash-200">Internet</dt>
            <dd className="text-ash-400">
              Health of your WAN path to anycast endpoints. This is a lower bound on the latency you
              will experience, never a prediction of Roblox performance.
            </dd>
          </div>
          <div>
            <dt className="text-ash-200">Roblox server</dt>
            <dd className="text-ash-400">
              Not measured. See the note above. KStrap labels this layer explicitly rather than
              leaving a blank where a number is expected.
            </dd>
          </div>
        </dl>
        <p className="mt-3 border-t border-charcoal-700/60 pt-3 text-2xs leading-relaxed text-ash-400">
          KStrap does not change your DNS settings, and it makes no claim that DNS changes reduce
          in-game ping.
        </p>
      </Panel>
    </div>
  );
}

function LayerCard({ layer }: { layer: LayerResult }) {
  const lvl = jitterLevel(layer.sample?.jitter_ms);
  const tone = layer.sample === null ? "idle" : lvl === "ok" ? "ok" : lvl === "warn" ? "warn" : lvl === "bad" ? "bad" : "idle";

  return (
    <div className="rounded-lg border border-charcoal-700/60 bg-graphite-900/40 p-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-white">{layer.label}</span>
        <Status tone={tone}>{layer.sample === null ? "n/a" : lvl}</Status>
      </div>

      {layer.sample ? (
        <>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="k-num text-2xl">
              {layer.sample.avg_ms === null ? "—" : layer.sample.avg_ms.toFixed(0)}
            </span>
            <span className="text-2xs text-ash-400">ms avg</span>
          </div>
          <dl className="mt-2 space-y-0.5 text-2xs text-ash-400">
            <div className="flex justify-between">
              <dt>min / max</dt>
              <dd className="font-mono">
                {layer.sample.min_ms ?? "—"} / {layer.sample.max_ms ?? "—"} ms
              </dd>
            </div>
            <div className="flex justify-between">
              <dt>jitter</dt>
              <dd className="font-mono">
                {layer.sample.jitter_ms === null ? "—" : `${layer.sample.jitter_ms.toFixed(1)} ms`}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt>loss</dt>
              <dd className="font-mono">
                {layer.sample.loss_pct.toFixed(0)}% ({layer.sample.received}/{layer.sample.sent})
              </dd>
            </div>
          </dl>
        </>
      ) : (
        <p className="mt-2 text-2xs leading-relaxed text-ash-400">
          {layer.unavailable_reason ?? "No sample."}
        </p>
      )}

      {layer.target && (
        <Tooltip content={`Probed: ${layer.target}`}>
          <p className="mt-2 cursor-help truncate font-mono text-2xs text-ash-400/70">{layer.target}</p>
        </Tooltip>
      )}
    </div>
  );
}
