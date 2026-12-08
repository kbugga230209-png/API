# KStrap — Architecture

**Version:** 1.0 · **Status:** Phase 1 implemented, Phases 2–5 scaffolded
**Related:** [`REPOSITORY_RESEARCH.md`](REPOSITORY_RESEARCH.md) · [`SECURITY.md`](SECURITY.md) · [`COMPATIBILITY.md`](COMPATIBILITY.md) · [`PROJECT_STATUS.md`](PROJECT_STATUS.md)

---

## 1. Design principles

1. **Local-first.** Settings, profiles, mod metadata and diagnostic history live in a local SQLite
   file. Nothing is uploaded. There is no telemetry, no account system, no analytics.
2. **No resident service.** KStrap is a normal foreground app. When the window is closed, nothing of
   ours is running. Monitoring runs only while the window is open and visible.
3. **Rust owns truth.** Every value the UI displays comes from a typed Rust command. The frontend
   computes nothing it presents as a measurement.
4. **Fail closed.** Restricted or unverified features are disabled, not "best effort".
5. **Every mutation is reversible.** Any change to a file outside KStrap's own data directory is
   preceded by a snapshot that can be restored byte-for-byte.
6. **No arbitrary execution.** The frontend cannot ask Rust to run an arbitrary command or open an
   arbitrary path. Every command is a narrow, typed, validated operation.

## 2. Why Tauri 2 (and not .NET/WPF like the incumbents)

| Criterion | WPF (.NET 6) | Electron | **Tauri 2** |
|---|---|---|---|
| Idle RAM on a 4 GB machine | ~90–150 MB | ~180–300 MB | **~45–90 MB** (system webview) |
| Installer size | ~60 MB self-contained | ~80–150 MB | **~6–12 MB** |
| Native Windows API access | excellent | via native module | **direct, in Rust** |
| Memory-safety of native layer | GC'd, but unsafe blocks | via module | **Rust** |
| Frontend iteration speed | slow (XAML) | fast | **fast (React)** |
| Attack surface | full .NET runtime | Node in-process | **no Node at runtime**; commands are allowlisted |

Tauri gives us a browser-grade UI at a fraction of the memory, with a Rust core that can call
`windows`/`windows-sys` directly. The one cost — the system WebView2 runtime — is present on
Windows 10 1803+ and Windows 11 by default, which matches our support floor.

**Rejected alternative:** a pure Rust GUI (egui/slint). Lower RAM still, but a hand-rolled toolkit
cannot hit the visual bar in §5 of the brief without a large investment, and accessibility support in
immediate-mode GUI is materially weaker.

## 3. Process and module topology

```
┌──────────────────────────────────────────────────────────────┐
│  KStrap.exe  (single process, no service, no IPC daemon)     │
│                                                              │
│  ┌────────────────────────┐   ┌───────────────────────────┐  │
│  │  WebView2 (React/TS)   │   │  Rust core (tokio)        │  │
│  │                        │   │                           │  │
│  │  pages/   (10 routes)  │◄──┤  commands/  (typed API)   │  │
│  │  stores/  (zustand)    │invoke  hardware/  sysinfo+WMI │  │
│  │  services/ (api.ts)    │   │  launcher/   detect+spawn  │  │
│  │  hooks/   (polling)    │   │  performance/monitor,prof │  │
│  │  components/ design sys│   │  graphics/   CBS + flags  │  │
│  └────────────────────────┘   │  network/    layered diag │  │
│                               │  mods/       catalogue    │  │
│                               │  security/   hash,allowlist│ │
│                               │  profiles/   snapshot/undo │ │
│                               │  diagnostics/ ring buffer  │ │
│                               │  database/   rusqlite      │ │
│                               └───────────────────────────┘  │
└──────────────────────────────────────────────────────────────┘
        │ reads (no write handles)                │ spawns
        ▼                                         ▼
  performance counters, registry,           RobloxPlayerBeta.exe
  %LocalAppData%\Roblox\*.xml, WMI           (official client only)
```

**Monitoring lifecycle.** Adaptive, driven by the UI:

| Condition | Interval | What runs |
|---|---|---|
| Window hidden or minimized | suspended | nothing |
| Dashboard visible, Roblox not running | 3 s | CPU, RAM |
| Roblox running | 1 s | CPU, RAM, per-process memory, GPU |
| Diagnostics page open | 500 ms | + frame-time stats from sampled data |

The frontend owns the timer and issues the `invoke`. When no page requests metrics, no timer exists.
This is the enforcement point for "idle CPU near zero".

## 4. Repository layout

```
kstrap/
├── src/                          React frontend
│   ├── app/            App.tsx router shell
│   ├── components/     design-system primitives (Card, Stat, Button, …)
│   ├── pages/          10 page components
│   ├── hooks/          useMetrics, useInvoke, useAsync
│   ├── services/       typed invoke wrappers (api.ts) — the ONLY invoke site
│   ├── stores/         zustand stores (settings, launch)
│   ├── styles/         tailwind.css + tokens
│   ├── types/          mirror of Rust DTOs
│   └── lib/__tests__/  vitest unit tests
└── src-tauri/
    ├── src/
    │   ├── main.rs             entry
    │   ├── lib.rs              app builder, state, command registry
    │   ├── error.rs            KStrapError → serialized error
    │   ├── commands/           #[tauri::command] surface
    │   ├── hardware/           CPU/RAM/GPU/OS/storage detection
    │   ├── launcher/           install detection, version, spawn
    │   ├── performance/        sampler, profiles
    │   ├── graphics/           GlobalBasicSettings + flag validator
    │   ├── network/            layered diagnostics
    │   ├── mods/               catalogue, integrity, install/rollback
    │   ├── security/           sha256, allowlist, update signature check
    │   ├── profiles/           snapshot + restore
    │   ├── diagnostics/        structured logs, ring buffer
    │   └── database/           rusqlite, migrations/
    ├── capabilities/     Tauri permission declarations (least privilege)
    └── Cargo.toml
```

## 5. The Rust ↔ TypeScript contract

One source of truth per direction. Rust structs derive `serde::Serialize`/`Deserialize` and are
mirrored in `src/types/`. Every command:

```rust
#[tauri::command]
pub async fn performance_snapshot(state: State<'_, AppState>) -> Result<PerformanceSnapshot, KStrapError>
```

Rules enforced by review and by tests:

- **No `String` for identifiers where an enum fits.** `ProfileKind`, `ScalingMode`, `GameTarget`
  are enums with `serde(rename_all = "snake_case")`.
- **No `unwrap()` in a command path.** Every fallible step returns `Result`.
- **Errors are typed.** `KStrapError` has a `code` (`not_found`, `permission_denied`,
  `unsupported`, `invalid_input`, `io`, `integrity`, `internal`) and a human `message`. The frontend
  branches on `code`, never on message text.
- **Nothing is a measurement unless it was measured.** Optional metrics are `Option<T>` and render
  as "Unavailable", never as `0`.

## 6. Data model (SQLite)

In `%APPDATA%\KStrap\kstrap.db`, WAL mode, foreign keys on.

| Table | Purpose |
|---|---|
| `schema_version` | migration tracking |
| `profiles` | id, name, kind, created_at, is_active |
| `profile_settings` | profile_id → (key, json_value) |
| `launch_history` | id, started_at, ended_at, place_id, exit_code, duration_ms |
| `snapshots` | id, created_at, label, manifest_json (path → sha256 of backup) |
| `mods` | id, slug, version, sha256, source_url, licence, status, installed_files_json |
| `diagnostic_runs` | id, created_at, kind, result_json |
| `settings` | key/value for app preferences |

Every table write that mutates user-visible state also writes a `snapshots` row first (§8).

## 7. Module designs

### 7.1 Launcher

Detection order (first hit wins, but **all** are enumerated):

1. Registry `HKCU\Software\Roblox\RobloxStudioBrowser` and the official install root
   `%LocalAppData%\Roblox\Versions\<version-guid>\`.
2. A folder is a valid version dir only if it contains `RobloxPlayerBeta.exe` (verified by reading the
   file header, not just `exists()`).
3. Version is read from `RobloxPlayerBeta.exe`'s file version info **and** the folder name, and both
   are reported; a mismatch is surfaced as an installation-health warning rather than silently
   resolved.

Launch is always `Command::new(player_exe).args(...)` with an argument vector — never a shell string —
so there is no injection surface. `-settingsfile <path>` is passed only when KStrap is applying a
graphics configuration.

**Health checks:** player present, version dir readable, install size sane, `ClientSettings` dir
writable, Studio present, and the client-binary hash recorded (for tamper detection only — KStrap
never modifies it).

### 7.2 Performance Engine

Sampling is on-demand, not a loop:

```
performance_snapshot() → { cpu_total_pct, ram_used_mb, ram_total_mb, ram_available_mb,
                           gpu: Option<GpuStats>, roblox: Option<ProcessStats>, sampled_at }
```

- System CPU/RAM via `sysinfo`.
- Roblox process memory and CPU only when a process named `RobloxPlayerBeta` exists.
- GPU utilization via `GPUEngine` performance counters where the driver exposes them; otherwise
  `None`. **We never synthesise a GPU number.**
- FPS is **not** read from the Roblox process. See §7.5.

Optimization profiles are *declarative and reversible*. A profile is a list of
`(target, action)` where action ∈ `disable_startup_app`, `set_priority_below_normal`,
`close_idle_browser`, `power_plan_balanced`. Every applied action is recorded in a snapshot with the
prior value, and `restore_snapshot` puts it back. Actions are refused outright for:

- Windows Defender / Security Center / antimalware services,
- any `Win32_System32` or `Win32_SysWOW64` path,
- `explorer.exe`, `dwm.exe`, `csrss.exe`, `winlogon.exe`, `services.exe`, `lsass.exe`,
- anything on an explicit deny-list in `performance::guard`.

### 7.3 Graphics Studio

Two distinct mechanisms, deliberately separated in the UI because they behave differently:

**A. Frame rate — `GlobalBasicSettings_13.xml`** (adopted pattern from RailStrap, reimplemented).

- Parse with `quick-xml`, edit **only** the `<Properties>` children named `FramerateCap` /
  `PerformanceStatsVisible`.
- Never regenerate the document. If the user's file has unknown structure, we refuse and report
  `unsupported` rather than risk corrupting it.
- Snapshot the original bytes to `%APPDATA%\KStrap\backups\` before the first write, and restore on
  request.
- The write happens on launch, because the client rewrites the file on exit.

**B. Allowlisted flags — `ClientAppSettings.json`** (official mechanism).

- KStrap writes the file into its own `Modifications\ClientSettings\` directory and passes
  `-settingsfile`.
- **Only allowlisted flags can be written.** The validator (`security::allowlist`) is the single
  gate; there is no code path that writes an arbitrary key.
- The allowlist is a data module with an explicit `VERIFIED_ON` date, exposed to the UI, so the user
  can see how fresh it is.

**What we do not do:** write `GraphicsQualityLevel` or `SavedQualityLevel`. Their authority is
unresolved in the ecosystem (see research §3.5) and a wrong guess is a silent no-op. They appear in
the UI as *unverified* with an explanation, and there is no control for them.

### 7.4 Mod Center

A mod is **data plus files**, never an executable and never a DLL.

```rust
pub struct ModManifest {
    pub slug: String, pub name: String, pub author: String, pub version: String,
    pub license: String, pub source_url: String,
    pub kind: ModKind,        // Cosmetic | UiTheme | CursorPack | Accessibility | Screenshot
    pub target: ModTarget,    // DesktopOnly | ClientAssets
    pub files: Vec<ModFile>,  // relative path + sha256 + size
    pub compatibility: Compatibility,
    pub assessment: SecurityAssessment,
}
```

`ModTarget::ClientAssets` is the only kind that touches the Roblox install, and it is restricted to
**asset replacement inside the version's `content/` tree** — the same category as Roblox's own
`ClientSettings` overrides and the cursor/sound packs Bloxstrap ships. It never writes `.exe`, `.dll`,
or anything under a signed/binary path, and the installer rejects any manifest containing them.

Install sequence (all-or-nothing):

1. Verify every file's SHA-256 against the manifest → `integrity` error on mismatch.
2. Verify `compatibility` against the detected client version.
3. Snapshot every path about to be overwritten.
4. Copy files, recording the exact list.
5. On any failure, roll back from the snapshot and report.

Uninstall is the reverse from the recorded file list, restoring originals from the snapshot.

### 7.5 Network Lab — honesty as an architectural constraint

Three layers, each labelled differently in the UI, because they measure different things:

| Layer | Method | What it actually proves |
|---|---|---|
| **Gateway** | ICMP/TCP to the default gateway from the routing table | local network health |
| **Internet** | ICMP/TCP to a small fixed set of anycast endpoints (1.1.1.1, 8.8.8.8) | WAN path health |
| **Roblox server** | **Not measured externally.** | — |

Roblox datacenters drop ICMP and expose no listening TCP port (verified in research §3.5; the
`ServerPing` implementation reports 100% loss as the *expected* case). KStrap therefore:

- **never displays a Roblox ping number it did not measure;**
- reports the joined server's region when derivable from the client log, and labels it as
  *inferred, not measured*;
- otherwise offers the honest fallback: it can enable Roblox's own in-game performance overlay
  (`PerformanceStatsVisible = true` in `GlobalBasicSettings_13.xml`), which shows the client's real
  round-trip time, and tells the user to read it there;
- applies a two-failure circuit breaker per address so unreachable hosts stop consuming timeouts.

DNS diagnostics resolve a fixed name list and report per-resolver timing. The UI states plainly that
DNS does not reduce in-game ping.

### 7.6 Profiles

A profile is a named bundle of `(module, key, value)` entries plus the monitoring cadence. Switching
profiles is transactional: snapshot → apply all → verify → commit, or roll back entirely.
`compare_profiles(a, b)` returns a diff table so a user can see exactly what changes before applying.

### 7.7 Security and updates

- **SHA-256 everywhere.** `security::hash` is the only hashing helper; used for mod files, snapshots,
  and update payloads. (We do not use the MD5 approach the incumbents use for package manifests —
  SHA-256 is cheap and MD5 is collision-broken.)
- **Signed updates.** The updater verifies an Ed25519 signature over the release manifest against an
  embedded public key before touching disk. No key, or a bad signature, means no update. The private
  key is never in this repository.
- **Crash reporting is opt-in and local by default**: a crash writes a redacted local log; nothing is
  sent anywhere unless the user explicitly exports it.
- **Least-privilege Tauri capabilities.** `capabilities/default.json` grants only `core:default` plus
  the specific window/event permissions used. No `shell:allow-execute` in the webview — process
  spawning exists only as a Rust-internal function behind typed commands.

## 8. Reversibility contract

Every mutating command follows the same shape:

```rust
let snapshot = snapshot::capture(&paths)?;   // sha256 + byte copy into backups/
match apply() {
    Ok(v)  => { snapshot.commit(); Ok(v) }
    Err(e) => { snapshot.rollback()?; Err(e) }
}
```

Snapshots are content-addressed and pruned to the most recent 20 per target. `restore_snapshot(id)`
is exposed in Settings and in Diagnostics.

## 9. Performance budget (targets, measured in `PERFORMANCE.md`)

| Metric | Target | Status |
|---|---|---|
| Installer size | < 12 MB | pending build |
| Idle RSS (window open, Roblox closed) | < 100 MB | pending measurement |
| Idle CPU (no page requesting metrics) | < 1% of one core | pending measurement |
| Background network requests while idle | 0 | by construction (no pollers) |
| Cold start to interactive | < 1.5 s | pending measurement |

These are **targets**. `PERFORMANCE.md` records what was actually measured on which machine, and will
say "not measured" where that is the truth.

## 10. Testing architecture

Three stages, per the brief's three-verification rule.

| Stage | Tooling | Scope |
|---|---|---|
| **1. Unit** | `vitest` (TS), `cargo test` (Rust) | validators, parsers, profile resolution, hash, snapshot logic, XML node editing, allowlist classification, DTO round-trips |
| **2. Integration** | `vitest` against a mocked `invoke`; `cargo test` with tempdirs | React→service→command contract shapes, SQLite migrations, mod install/rollback against fixture trees, config apply/restore, error propagation by `code` |
| **3. Real-world** | manual, on Windows 10/11 hardware | clean install, first run, detection, launch, RSS/CPU, profile switch, mod install/undo, network diag, update, crash recovery, uninstall |

Stage 3 **cannot be automated in this environment** (Linux, no Windows host, no Rust toolchain).
`TESTING.md` records which stages were executed and which remain pending. We do not mark a stage
passed that was not run.

## 11. Technology decisions log

| Decision | Choice | Rejected | Why |
|---|---|---|---|
| Shell | Tauri 2 | Electron, WPF, egui | memory + native access + security model |
| Frontend | React 18 + TS strict | Svelte, Solid | ecosystem, testability, hiring clarity |
| Styling | Tailwind + tokens | CSS-in-JS | no runtime cost, consistent spacing scale |
| State | zustand | Redux | tiny, no boilerplate, fine-grained selectors |
| Animation | framer-motion, ≥3 uses only | CSS-only, GSAP | restrained motion where state changes matter |
| DB | SQLite via `rusqlite` (bundled) | JSON files, sled | real queries for history; no external service |
| XML | `quick-xml` | `roxmltree`, LINQ-equivalent | streaming + precise node control |
| Hashing | SHA-256 | MD5 (incumbents) | MD5 is broken; cost is negligible |
| Errors | typed `KStrapError` with `code` | string errors | frontend branches on code, not prose |
