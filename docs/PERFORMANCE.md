# KStrap — Performance

**Last updated:** 2026-12-08
**Status:** targets defined, **measurements pending** — this document will not invent numbers.

---

## 1. The rule this document follows

A performance claim is a measurement plus the machine it was taken on. KStrap has been built in a
Linux sandbox with no Windows host and no Rust toolchain, so **no runtime figure in this document has
been observed**. Every cell marked *pending* is genuinely unmeasured.

Publishing a plausible-looking "idle: 47 MB" would be the exact failure mode this project exists to
avoid in the Roblox-optimisation space. So it is absent.

---

## 2. Targets

| Metric | Target | Rationale |
|---|---|---|
| Installer size | < 12 MB | Tauri produces 6–12 MB; the audited .NET launchers ship 60 MB+ self-contained. |
| Idle RSS, window open, Roblox closed | < 100 MB | The brief's target. Dominated by the WebView2 shared runtime, not by KStrap. |
| Idle CPU, no page requesting metrics | < 1% of one core | Achieved structurally: no timer exists. |
| Idle network requests | 0 | No pollers, no telemetry, no update check on a timer. |
| Cold start to interactive | < 1.5 s | 75.9 kB gzipped JS; no server round-trip. |
| Frontend re-render on a metric tick | 4 components | Only the cards that display a value subscribe to it. |

## 3. How the design makes the targets achievable

### 3.1 There is no background work by default

The single largest determinant of idle CPU is whether anything is scheduled to run. In KStrap:

- Rust runs **no** background loop. Every command is invoked by the frontend and returns.
- No service, daemon, tray agent or scheduled task is installed.
- `useAdaptivePolling` creates **no timer at all** when the document is hidden:

```ts
const hidden = document.visibilityState === "hidden";
if (hidden) {
  return; // suspended entirely: no setTimeout exists while hidden
}
```

A minimised KStrap therefore consumes zero CPU and performs zero IPC. This is a structural property of
the code, not a tuning parameter.

### 3.2 The monitoring ladder is explicit, not per-component

Intervals come from one documented ladder (`cadenceIntervals`) plus fixed per-page constants:

| Context | Interval |
|---|---|
| Window hidden | suspended (no timer) |
| Idle > 30 s, visible | 5–15 s depending on the user's cadence setting |
| Actively used, Roblox closed | 1–3 s |
| Roblox running, Performance page open | 500 ms–1 s |
| Potato profile's own sampler | 3 s (the sampler must not cost frames on a 2-core machine) |

### 3.3 No runaway animations

Framer Motion is installed but used only where a state change benefits from motion. Meters transition
`width` over 200 ms and nothing else; there are no springs on polling data, because a bar that springs
on every tick forces a repaint for no informational gain. `prefers-reduced-motion` disables all of it.

### 3.4 Bounded memory everywhere

| Structure | Bound |
|---|---|
| Log ring buffer | 500 records (`LogBuffer::new(500)`) |
| Background process list | 5 entries per sample |
| Install-size walk | depth 3, 20 000 files |
| Snapshots | pruned to the newest 20 (configurable 1–50) |
| Ping probes per run | 5 per target |

### 3.5 Binary size

`Cargo.toml` uses `opt-level = "s"`, `lto = true`, `codegen-units = 1`, `strip = true`,
`panic = "abort"` — the same release discipline observed in Froststrap's backend, adopted because it
is correct for a downloadable desktop utility.

Measured so far (frontend only, from a real build in this environment):

```
dist/index.html                   0.84 kB │ gzip:  0.48 kB
dist/assets/index-*.css          26.56 kB │ gzip:  5.97 kB
dist/assets/core-*.js             2.70 kB │ gzip:  1.11 kB
dist/assets/index-*.js          248.80 kB │ gzip: 75.90 kB
✓ built in 1.74s
```

## 4. Measurement protocol (to be executed on Windows)

Record for each of Windows 10 22H2 and Windows 11 24H2, on a 4 GB / 8 GB / 16 GB machine:

1. Cold start: time from process start to the Dashboard rendering its first real value.
2. Idle RSS after 60 s with the window focused and no page polling.
3. Idle RSS after 60 s with the window **minimised** (expect the largest drop).
4. CPU time consumed over 5 minutes, both focused and minimised.
5. Private bytes with the Performance page open and Roblox running.
6. Number of outbound TCP connections while idle (expect 0 after launch).
7. Frontend heap after 30 minutes of normal use (leak check: compare to minute 1).
8. Installer size for both NSIS and MSI targets.

Each figure goes in a table below with its machine specification. Until then, the table stays empty:

| Metric | Windows 10 22H2, 4 GB | Windows 10 22H2, 8 GB | Windows 11, 16 GB |
|---|---|---|---|
| Cold start | pending | pending | pending |
| Idle RSS (focused) | pending | pending | pending |
| Idle RSS (minimised) | pending | pending | pending |
| CPU over 5 min (focused) | pending | pending | pending |
| CPU over 5 min (minimised) | pending | pending | pending |
| Frontend heap, 30 min | pending | pending | pending |
| Installer (NSIS / MSI) | pending | pending | pending |

## 5. Known performance risks

| Risk | Impact | Mitigation |
|---|---|---|
| WebView2 baseline RSS | Likely the dominant term against the 100 MB target | Cannot be reduced by KStrap; the shared runtime is outside our control. Document the floor honestly rather than claiming the target is met. |
| `sysinfo` full process enumeration | O(n) in process count per sample | Sampling is on demand and stops when hidden; `top_background` is truncated to 5. |
| WMI PowerShell calls (GPU, adapters) | ~200–400 ms each, one-off | Only on explicit user action or page mount, never polled. Cached for the page lifetime. |
| Snapshot disk growth | Each snapshot copies whole files | Pruned to 20 by default; snapshot directories pruned by timestamp. |
| Large `GlobalBasicSettings_13.xml` | Re-serialisation cost | File is a few kB in practice; parsed once per action. |
