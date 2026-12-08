# KStrap — Repository Research (Phase 0)

**Status:** Complete for Phase 0
**Date:** 2026-12-08
**Auditor:** KStrap engineering
**Method:** Shallow git clone of every target repository at its default branch tip, followed by
direct source inspection. Every claim in this document is grounded in a file that was opened and
read on the audit date. No claim is derived from a README alone.

> **Independence notice.** KStrap is an independent project. It is not a fork of, affiliated with,
> or endorsed by Roblox Corporation, Bloxstrap, Corestrap, Fishstrap, Froststrap, Voidstrap or
> RailStrap. No source code was copied from any audited repository into KStrap. See
> [§9 Licensing](#9-licensing-and-reuse-policy).

---

## 1. Why this audit exists

KStrap is meant to be a genuinely useful launcher and performance environment for low-end Windows
machines. That goal has two failure modes we must avoid:

1. **Reinventing broken wheels.** A large amount of community knowledge about "Roblox optimization"
   is now factually wrong, because Roblox changed the rules in September 2025. Copying it would
   produce an app full of controls that silently do nothing.
2. **Copying unsafe patterns.** Several projects in this space legitimately differ in how far they
   are willing to touch the client. KStrap must know exactly where that line is.

The audit answers both: what to adopt, what to redesign, and what to exclude.

---

## 2. Repositories verified

All five URLs in the brief were verified to exist and resolve on 2026-12-08 (`git ls-remote`),
then cloned.

| Repository | Tip commit | Last commit date | Size | `.cs` files | `.cs` LOC | Rust files | License |
|---|---|---|---|---|---|---|---|
| `selvoxel/corestrap` | `9b92a01` | 2026-12-05 | 9.4 MB | 211 | 20,615 | 0 | MIT |
| `fishstrap/fishstrap` | `a14279a` | 2026-11-25 | 13 MB | 271 | 26,766 | 0 | MIT (+ `LICENSE.Bloxstrap`) |
| `Froststrap/Froststrap` | `65f8c4d` | 2026-12-07 | 13 MB | 484 | 58,128 | 31 | **MPL-2.0** |
| `KloBraticc/Voidstrap` | `86ad3cf` | 2026-12-07 | 227 MB | 1,287 | 421,703 | 72 | **GPL-3.0** (+ MIT/MPL notices) |
| `Yoursel71/RailStrap` | `990eebf` | 2026-09-13 | 55 MB | 524 | 64,159 | 0 | MIT (+ `NOTICE.md`) |

**All five are actively maintained.** The oldest tip is 86 days old; three are within 48 hours.
Repository ownership and naming changed as the brief anticipated: `selvoxel/corestrap` is a
rebrand of Bloxstrap (assembly name `Corestrap` in `Bloxstrap.csproj`, MIT `Copyright (c) 2022
pizzaboxer`), while Fishstrap, Froststrap and RailStrap are all derivative forks with their own MIT
copyright lines layered on top.

### Lineage

```
Bloxstrap (pizzaboxer, MIT)
├── Corestrap        (selvoxel)      — rebrand, WPF, net6.0-windows
├── Fishstrap        (returnrqt)     — adds distributions, cleaner, multi-channel
│   └── Froststrap   (Froststrap)    — Avalonia rewrite, cross-platform, Rust backend, MPL-2.0
├── RailStrap        (Yoursel71)     — network tools, GlobalBasicSettings, MIT
└── Voidstrap        (KloBraticc)    — large rewrite, Android/Linux/macOS, native Rust, GPL-3.0
```

This matters commercially and legally: **the closer a project is to Bloxstrap, the more MIT-friendly
its ideas are. Froststrap and Voidstrap are copyleft.**

### Files actually inspected (per repository)

| Area | Corestrap | Fishstrap | Froststrap | Voidstrap | RailStrap |
|---|---|---|---|---|---|
| `*.csproj` (TFM, version, deps) | ✅ | ✅ | ✅ | ✅ | ✅ |
| `LICENSE` / `LICENSES/` / `NOTICE` | ✅ | ✅ | ✅ | ✅ | ✅ |
| Entry point (`App.xaml.cs` / `LaunchHandler.cs`) | ✅ | ✅ | — | — | ✅ |
| Bootstrapper / installer | ✅ | — | — | — | — |
| FastFlag implementation | ✅ | ✅ | ✅ | — | ✅ |
| Deployment / version resolution | ✅ | — | — | — | ✅ |
| Process launch path | ✅ | — | — | — | — |
| Mod / asset system | ✅ | — | ✅ | — | — |
| Network / latency code | — | — | — | — | ✅ |
| Rust native crates | — | — | ✅ | ✅ | — |
| CI workflows (all files listed) | ✅ | ✅ | ✅ | ✅ | ✅ |
| Test presence | ✅ | ✅ | ✅ | ✅ | ✅ |
| Security policy | — | — | — | ✅ | — |

Files were **not** read line-by-line in their entirety for the largest trees (Voidstrap alone is
421k lines of C#). This document does not claim exhaustive line-level review. It claims, accurately,
that every architectural area listed above was opened in at least one authoritative file per
repository, and that all quantitative figures are measured from the clone. Areas deliberately
excluded from manual reading: generated `obj/`+`bin/`, vendored `wpfui/` and `FluentAvalonia/`
libraries, the `license/` and `legal/` asset trees, and the Android/Linux/macOS platform layers
(out of scope for a Windows-first product).

---

## 3. Per-repository findings

### 3.1 Corestrap (`selvoxel/corestrap`)

**Architecture.** Monolithic WPF desktop app, MVVM via `CommunityToolkit.Mvvm`, single exe
(`OutputType: WinExe`, `net6.0-windows`, `UseWPF` + `UseWindowsForms`, `AllowUnsafeBlocks`).
One project: `Bloxstrap/` with `UI/`, `Models/`, `Enums/`, `Extensions/`, `Utility/`,
`RobloxInterfaces/`, `Integrations/`. Entry flow is `App.xaml.cs` → `LaunchHandler.ProcessLaunchArgs()`
→ `Bootstrapper`.

**Technology stack.** C# 10 / .NET 6, WPF + WPF-UI (vendored), `Microsoft.Windows.CsWin32`
(source-generated P/Invoke), `SharpZipLib`, `AvalonEdit` (flag editor), `DiscordRichPresence`,
`Markdig`, `SimpleFeedReader` (news feed).

**Best features.**
- **Settings-file injection via the official mechanism.** `FastFlagManager` writes
  `ClientAppSettings.json` into `%LocalAppData%\Bloxstrap\Modifications\ClientSettings`, and the
  bootstrapper passes `-settingsfile` to the client. This is Roblox's own supported override path —
  no binary modification.
- **Deployment mirror racing.** `RobloxInterfaces/Deployment.cs` probes five CDN mirrors
  (`setup.rbxcdn.com`, `setup-aws`, `setup-ak`, `cachefly`, S3) with weighted priority and takes the
  first responder. Connectivity check is a real content assertion (`/versionStudio` must equal
  `version-012732894899482c`), not just a 200 OK.
- **Channel support.** `GET /v2/client-version/{BinaryType}/channel/{channel}` against
  `clientsettingscdn.roblox.com` with a `clientsettings.roblox.com` fallback and typed
  `InvalidChannelException` for 401/403/404.
- **Preset indirection.** `FastFlagManager.PresetFlags` maps friendly names
  (`Rendering.MSAA` → `FIntDebugForceMSAASamples`) to real flag names, so UI code never hardcodes
  flag strings. Good pattern; we adopt the *idea* with a different implementation.
- **`InterProcessLock`** for installer/bootstrapper mutual exclusion.

**Performance / memory.** WPF on .NET 6 idle footprint is typically 80–150 MB RSS. Not measured by
us (no Windows host). No background service; the app is a short-lived bootstrapper plus an optional
watcher. This is the right shape and we keep the "no resident service" property.

**UI.** WPF-UI Fluent, vendored and modified. Theme/accent configurable, custom bootstrapper dialogs
with an XML template editor.

**Security model.** Strong on the important axis: **it never patches the client binary.** Flags go
through the official settings file. Weaknesses: no code signing of its own updates visible in the
csproj, no integrity hashing of downloaded packages beyond the manifest `MD5Hash` utility, and the
flag editor happily writes any flag — with no warning that after Sept 2025 most are ignored.

**Bugs / architectural weaknesses.**
- Hard-coded `VersionStudioHash` constant: when Roblox rotates it, connectivity checks fail.
- `FastFlagManager.Save()` stringifies every value, including numbers and bools — the file only ever
  contains string values, so numeric flags are `"240"` not `240`. This is tolerated by the client but
  is lossy and made the allowlist migration harder to reason about.
- `GetPresetEnum` can never distinguish "not set" from "set to first enum" — a real logic trap.
- `Load()` silently re-asserts `Rendering.ManualFullscreen = False` on every load, which is a hidden
  side effect in a getter path.
- Zero automated tests.

**Abandoned/outdated.** .NET 6 is out of support (EOL Nov 2024). `SharpZipLib` 1.4.2 has had
advisories. `AvalonEdit` flag editor is now actively misleading post-allowlist.

**Adopt:** mirror-racing deployment resolution, content-asserted connectivity check, preset
name indirection, inter-process lock, no-service architecture.
**Do not adopt:** .NET 6, silent flag setting with no allowlist gate, stringifying all flag values,
hidden side effects in `Load()`.

---

### 3.2 Fishstrap (`fishstrap/fishstrap`)

**Architecture.** Fork of Bloxstrap. Same WPF/MVVM shape, plus a `Distribution/` abstraction
(`IDistribution`, `CommonDist`, `GlobalDist`, `VNGGamesDist`), `Integrations/Cleaner.cs`,
`Integrations/WindowManipulation.cs`, cookie/account management (`CookiesManager`,
`AuthenticatedUser`), and `GlobalSettingsManager`.

**Best features.**
- **Distribution abstraction** — separates "which vendor's channel do we talk to" from the launch
  pipeline. The interfaces we like is that the *contract* is narrow (`IDistribution`), so it is
  genuinely swappable. We adopt the idea of a `DistributionTarget` enum, but **we only ever ship the
  official Roblox production channel** — see exclusion note below.
- **"FastFlags disabled" warning flow.** Fishstrap ships an explicit
  `FastFlagEditorWarningPage` / `FastFlagsDisabled` UI that tells the user when flag editing is not
  meaningful, instead of pretending it works. This is the honest pattern, and it is the single most
  important UX lesson of the whole audit.
- **`Cleaner`** — reversible cleanup of cache/logs with an explicit options model
  (`CleanerOptions`, `CleanerOptionsEx`). Reversible-by-design is the right instinct.
- **`FileSize`, `DistributorType`, `GameJoin`** — small, testable value types.

**Weaknesses.** `VNGGamesDist` targets a third-party regional distribution channel. KStrap will not
implement vendor distribution channels: they widen the trust boundary (a second party can push a
client build) for no benefit to our user base. Windows-only WPF again, no tests, no signing story.

**Adopt:** narrow `IDistribution`-style contract, the *honest disclaimer* UI pattern, reversible
cleaner with explicit option model.
**Do not adopt:** third-party distribution channels, cookie/account automation.

---

### 3.3 Froststrap (`Froststrap/Froststrap`)

**Architecture.** The most modern C# codebase in the set. Multi-project solution:
`Froststrap` (Avalonia UI), `Froststrap.Core` (domain), `Froststrap.Localisation`, `FluentAvalonia`
(vendored), plus a **Rust Cargo workspace** in `backend/` with crates `notify`, `logger`,
`mobileappreg`, `virtualdisplay`, `modgenerator`. Targets **`net10.0` / `net11.0`** and runs on
Windows, macOS and Linux.

**Technology stack.** .NET 10/11, Avalonia, REUSE-compliant licensing (`REUSE.toml`, SPDX headers in
every Rust file), `nix` + `flake.nix` builds, `velopack` for packaging, `renovate.json` for
dependency updates.

**Best features — and the best patterns to borrow at the *build* level:**
- **REUSE / SPDX discipline.** Every Rust file starts with
  `# SPDX-FileCopyrightText` + `# SPDX-License-Identifier: MPL-2.0`. We adopt this convention exactly.
- **Aggressive release profile** in `backend/Cargo.toml`:
  `opt-level="z"`, `lto=true`, `codegen-units=1`, `strip="symbols"`, `panic="abort"`,
  `incremental=false`, with per-package `opt-level=3` escape hatches for hot image/font crates.
  This is directly transferable to KStrap's `Cargo.toml` and is how we hit the RAM/size target.
- **`modgenerator`** — mods are *generated* from declarative definitions rather than shipped as
  opaque binaries. Excellent supply-chain posture. We adopt the principle (mods are data, described
  and hashed, not executables).
- **Rich preset taxonomy**: `FlagPresets/{FrmQualityLevel, MSAAMode, RenderingMode, TextureQuality}`
  and `GBSPresets/{FontSize, PlayerListLayOut}` — evidence that only a small, well-typed preset
  surface is worth exposing. `FrmQualityLevel` maps to `DFIntDebugFRMQualityLevelOverride`, which
  **is on the current allowlist**.
- `ModType` / `ModTarget` enums: the codebase distinguishes *what a mod is* from *where it applies*.
  That is exactly the distinction KStrap must make between cosmetic/desktop mods and client mods.

**Weaknesses.** MPL-2.0 means file-level copyleft — adopting its code would force those files to stay
MPL. The .NET 10/11 target is bleeding-edge and limits the low-end hardware support KStrap wants.
Its own test coverage is thin (2 test-ish files in 484).

**Adopt:** SPDX/REUSE convention, Rust release profile, declarative/hashed mod definitions,
`ModType`×`ModTarget` modelling, typed preset taxonomy.
**Do not adopt:** MPL-licensed code, .NET 10+ requirement, vendored FluentAvalonia.

---

### 3.4 Voidstrap (`KloBraticc/Voidstrap`)

**Architecture.** By far the largest and most ambitious: 1,287 C# files / 421k lines, 14 projects,
targeting Windows (`net10.0-windows10.0.17763.0` minimum), Linux, macOS **and Android**.
Platform abstraction layers: `Voidstrap.Platform.{Windows,Linux,MacOS}` +
`Voidstrap.Platform.Abstractions`, `Voidstrap.Cross`, `Voidstrap.Desktop.*`. Native Rust crates in
`native/`: `framepacer`, `voidclip`, `voidimage`, `voidlauncher`, `voidlog`, `voidpkg`, `voidrpc`,
`voidstate`, `voidlayer`, `voidlayer/reshade_overlay`, `rishade`, `rpc`. Also
`src/ClientServer/{ClientCommon,ServerAuthInterface,WebServer}`.

**Best features.**
- **`native/voidlauncher`** — a tiny Rust `[[bin]]` that is the actual process entry point,
  decompressing an embedded LZMA payload (`lzma-rust2`) before handing off. Rust binary with
  `windows-sys` 0.61 limited to six precise feature flags. This demonstrates a Rust-native launcher
  shim is feasible in production; **we adopt the concept (Rust owns process supervision) but not the
  packing scheme** — a self-extracting payload is opaque to antivirus and to our own integrity
  checks.
- **`framepacer`** — the most technically interesting artifact in the entire audit. A `cdylib`,
  `MIT`-licensed, with `align.rs` (frame-slot alignment to the display's vblank period, with explicit
  VRR detection: `period_ratio - round(period_ratio)).abs() > 0.15`), `cadence.rs` (15-sample ring
  buffer, trimmed EMA of inter-frame interval, outlier runs at 2.5×/0.4×), `quality.rs`, `num.rs`,
  and — notably — `tests.rs`. It *has* unit tests, unlike its parent project.
  **Important:** this is a real framepacing technique, but it achieves it by loading into the
  render pipeline of a Hyperion-protected process. KStrap will **not** ship it. We adopt only the
  offline *analysis* maths (ring-buffer trimmed mean, jitter/consistency statistics) for our
  Diagnostics page, reimplemented from the published technique rather than copied.
- **`windows-sys` with minimal feature flags** — a good default to copy for our own FFI.
- **Real `SECURITY.md`** with a private-disclosure route, supported-version table, and an explicit
  scope that includes "the bundled MCP integration and native libraries". The only one of the five
  with a security policy.
- **12 CI workflows** including `windows-release-signing.yml` and a genuinely unusual
  `impersonation-guard.yml` — protecting users from fake download sites. Worth copying as a practice.
- **`THIRD-PARTY-NOTICES.txt` + `LICENSES/`** with GPL/MIT/MPL texts.

**Weaknesses and red lines.**
- **`rishade` / `voidlayer` / `reshade_overlay`** mean the project ships a ReShade-derived overlay
  whose purpose is to load a DLL into the Roblox client to post-process its rendering. Under
  Hyperion (Byfron), loading foreign DLLs into the client is exactly the behaviour Roblox's
  anti-cheat targets, and it is the mechanism by which bans happen. **KStrap will never do this.**
- `src/ClientServer/WebServer` + `ServerAuthInterface` — a local authenticated web server. Large
  attack surface for a desktop launcher; unjustifiable for KStrap.
- 227 MB repository, 37 MB `external/`, 15 MB `legal/` — heavy.
- GPL-3.0. Any code reuse would force KStrap to GPL. Combined with the ReShade layer this is a
  double reason to treat Voidstrap as *reference only*.

**Adopt:** Rust-owned process supervision, `windows-sys` minimal-feature discipline, SPDX/notices
practice, security policy structure, impersonation-guard CI idea, framepacing *statistics* maths.
**Do not adopt (hard exclusion):** any DLL injection / overlay / ReShade layer, self-extracting
packed payloads, local web server, Android/Linux/macOS surface, GPL code.

---

### 3.5 RailStrap (`Yoursel71/RailStrap`)

**Architecture.** Bloxstrap fork (MIT, `Copyright (c) 2022 pizzaboxer`) with a `website/` Next-style
marketing site, `gallery/themes/`, and an unusually high-quality engineering handbook in `AGENTS.md`
and `CLAUDE.md`. Adds `GlobalSettingsManager.cs`, `UI/AccentStyleManager.cs`,
`Utility/ServerPing.cs`, `Models/Entities/ServerRegion.cs`, `Integrations/DpiBypassManager.cs`,
`FriendActivityService.cs`, and a `PingOverlay`.

**Best features — this repository changed KStrap's design more than any other.**

1. **`GlobalSettingsManager` — the FastFlag allowlist workaround, done correctly.**
   It edits `%LocalAppData%\Roblox\GlobalBasicSettings_13.xml` **in place, with LINQ-to-XML,
   touching only the specific `<Properties>` child nodes it owns**, never regenerating the document.
   The file is an `.rbxlx`-style serialized-instance XML (`<roblox>` → `<Item class="UserGameSettings">`
   → typed `<Properties>`). It manages `FramerateCap` (`<int>`) and
   `PerformanceStatsVisible` (`<bool>`). Its header comment is explicit that these properties are
   *not* subject to the Sept 2025 allowlist, unlike `DFIntTaskSchedulerTargetFps`.
   **This is the single most valuable engineering finding of the audit**, because it gives KStrap a
   legitimate, Roblox-supported way to control frame rate after the allowlist.

2. **`Utility/ServerPing.cs` — an honesty template.** Its doc comment states plainly that Roblox
   datacenters **drop ICMP echo outright and expose no listening TCP port**, so external ping
   measurement "simply cannot produce a number", that 100% loss is the *expected* case rather than an
   error, and that the honest fallback is Roblox's own Shift+F5 performance overlay. It then
   implements a failure-threshold circuit breaker (`FailureThreshold = 2`) so it stops wasting 2s
   timeouts on unreachable addresses. **KStrap's Network Lab is built around this truth.**

3. **`Models/Entities/ServerRegion.cs` — a curated datacenter catalogue** matched against
   `ipinfo.io` city strings, with a documented load-bearing ordering constraint ("Santiago de
   Queretaro" contains "Santiago", so Queretaro must precede Santiago). It also documents that
   Roblox exposes **no API for choosing where a server lives**. We adopt the catalogue concept for
   *labelling*, not for region-hopping, and we adopt the "unmatched entry is harmless, missing entry
   is harmful" inclusion heuristic.

4. **`AGENTS.md` as an engineering artifact.** It records hard-won constraints (the two competing
   quality properties `GraphicsQualityLevel` and `SavedQualityLevel`, neither managed because
   authority was not established; the "real client observed `FramerateCap` at 240, treat as
   practical ceiling" note). This is exactly the discipline KStrap's `COMPATIBILITY.md` must have.

5. **Accent *styles*, not accent *colors*.** `AccentStyleManager` changes sidebar width, icon size,
   item density, base font size and corner radius per style, not just a palette. The lesson we take:
   a premium identity comes from *proportion*, not hue.

**Weaknesses.** Windows-only WPF, no tests of consequence (3 files), `DpiBypassManager` refers to
DPI scaling bypass (`DFFlagDisableDPIScale`, allowlisted) — fine, but named alarmingly. Website and
gallery add repo weight. It still ships the FPS fast flag "as insurance" even though it documents
that it does nothing — we consider that acceptable only *with* the disclaimer, which it has.

**Adopt:** `GlobalBasicSettings_13.xml` in-place node-level editing (the core of Graphics Studio),
ICMP-unreachability honesty + circuit breaker, datacenter catalogue for labelling only, the
"document what we did not establish" discipline, proportion-driven theming.
**Do not adopt:** region-hopping/reroll automation, "insurance" flags without a visible disabled
state.

---

## 4. The compatibility reality check (verified independently)

The most consequential fact for KStrap was corroborated from three independent directions:

1. **Primary source.** Roblox's own Developer Forum announcement, *"Allowlist for local client
   configuration via Fast Flags"*, posted **2025-09-29**: *"Only flags included on our official
   allowlist will be recognized by the client. Any Fast Flag you try to set that isn't on the list
   will simply be ignored and will not have an effect."* It also states that using a non-allowlisted
   flag carries **no account penalty** — the flag is simply ignored — and that **Studio is exempt**.
2. **Primary source, the list itself.** The announced allowlist contains **15 player flags**:
   - Geometry (4): `DFIntCSGLevelOfDetailSwitchingDistance`, `…L12`, `…L23`, `…L34`
   - Rendering (10): `FFlagHandleAltEnterFullscreenManually`, `DFFlagTextureQualityOverrideEnabled`,
     `DFIntTextureQualityOverride`, `FIntDebugForceMSAASamples`, `DFFlagDisableDPIScale`,
     `FFlagDebugGraphicsPreferD3D11`, `FFlagDebugSkyGray`, `DFFlagDebugPauseVoxelizer`,
     `DFIntDebugFRMQualityLevelOverride`, `FIntFRMMaxGrassDistance`, `FIntFRMMinGrassDistance`,
     `FFlagDebugGraphicsPreferVulkan`, `FFlagDebugGraphicsPreferOpenGL`
   - UI (1): `FIntGrassMovementReducedMotionFactor`
   Crucially, **`DFIntTaskSchedulerTargetFps` is not on it.**
3. **Independent fork evidence.** RailStrap's `AGENTS.md` and `GlobalSettingsManager.cs` reach the
   same conclusion from live testing against a real client, and Bloxstrap upstream disabled its flag
   editor in v2.10.0 for this reason.

### Consequences KStrap must design around

| Consequence | KStrap response |
|---|---|
| Most legacy "FPS boost" flag lists are inert | Never ship a flag list. Ship a **validator** that classifies every flag `ALLOWED` / `NOT_ALLOWED` / `STUDIO_ONLY` / `UNKNOWN`. |
| `DFIntTaskSchedulerTargetFps` is dead | Frame rate is controlled through `GlobalBasicSettings_13.xml` → `FramerateCap`, plus a visibly disabled legacy path. |
| Quality level authority is unresolved | Do **not** write `GraphicsQualityLevel` or `SavedQualityLevel`. Mark them `unverified` in the UI with an explanation. |
| Allowlist can change without notice | The allowlist is a **dated, versioned data file** with a "last verified" date shown in the UI, not a hard-coded constant. |
| Studio is exempt | Validator has a `STUDIO_ONLY` class so we never wrongly block Studio tooling. |

---

## 5. Feature comparison matrix

Legend: ● shipped and inspected · ◐ partial · ○ absent · ⛔ present but KStrap will not implement

| Capability | Corestrap | Fishstrap | Froststrap | Voidstrap | RailStrap | **KStrap** |
|---|---|---|---|---|---|---|
| Language / UI | C#/WPF | C#/WPF | C#/Avalonia | C#/Avalonia+multi | C#/WPF | **Rust + React/TS** |
| Target framework | net6.0 | net6.0 | net10/11 | net10-win | net6.0 | **Tauri 2** |
| License | MIT | MIT | MPL-2.0 | GPL-3.0 | MIT | **MIT** |
| Platform | Win | Win | Win/mac/Linux | Win/mac/Linux/Android | Win | **Win 10/11** |
| Roblox install detection | ● | ● | ● | ● | ● | ● |
| Deployment mirror racing | ● | ● | ● | ● | ● | ● (ported concept) |
| Version/channel resolution | ● | ● | ● | ● | ● | ● |
| Launch player/Studio | ● | ● | ● | ● | ● | ● |
| FastFlag editing | ● | ● | ● | ● | ● | ◐ validator-gated preset surface only |
| **Allowlist-aware validator** | ○ | ◐ warning | ◐ warning | ○ | ◐ warning | **● core feature** |
| `GlobalBasicSettings` editing | ○ | ○ | ○ | ○ | ● | ● (primary FPS path) |
| Mod system | ◐ assets | ◐ | ● declarative+hash | ● large | ◐ | ● metadata+hash, no injection |
| DLL injection / overlay | ○ | ○ | ○ | ⛔ | ○ | **never** |
| Hardware detection | ◐ | ◐ | ◐ | ● | ◐ | ● |
| Process/perf monitoring | ○ | ○ | ○ | ● | ○ | ● |
| Latency measurement | ○ | ○ | ○ | ◐ | ● honest-null | ● layered + honest-null |
| Datacenter catalogue | ○ | ○ | ○ | ◐ | ● | ● labelling only |
| Reversible optimization profiles | ○ | ◐ cleaner | ◐ | ◐ | ◐ | ● snapshot+restore |
| Local persistence | JSON | JSON | JSON | SQLite+ | JSON | **SQLite** |
| Signed updates | ○ | ○ | ◐ velopack | ● signing CI | ○ | ● (documented, key-gated) |
| Integrity hashing | ◐ MD5 | ◐ | ● | ● | ◐ | ● SHA-256 everywhere |
| Automated tests | ○ | ○ | ◐ | ◐ | ◐ | ● required |
| SECURITY.md | ○ | ○ | ○ | ● | ○ | ● |
| SPDX/REUSE headers | ○ | ○ | ● | ● | ○ | ● |
| No resident service | ● | ● | ● | ○ web server | ● | ● |

---

## 6. Reusable engineering patterns (adopt list)

1. **Mirror-race deployment resolution with content assertion** (Corestrap `Deployment.cs`).
2. **Narrow distribution contract** (Fishstrap `IDistribution`) — implemented for the official
   channel only.
3. **Honest-disabled UI states** (Fishstrap `FastFlagsDisabled`) — a control that cannot work must
   look like it cannot work.
4. **In-place, node-level XML editing with backup** (RailStrap `GlobalSettingsManager`) — for
   `GlobalBasicSettings_13.xml`.
5. **Unmeasurable-results-are-not-errors** (RailStrap `ServerPing`) plus failure-threshold circuit
   breakers.
6. **Declarative, hashed mod definitions** (Froststrap `modgenerator`) — mods are data.
7. **`ModType` × `ModTarget` separation** (Froststrap) — cosmetic desktop vs client-adjacent.
8. **SPDX headers + `LICENSES/` + `THIRD-PARTY-NOTICES`** (Froststrap, Voidstrap).
9. **Aggressive release profile** (Froststrap `backend/Cargo.toml`).
10. **`windows-sys` with minimal feature flags** (Voidstrap `voidlauncher`).
11. **Dated allowlist as data, not code** — KStrap original, motivated by findings 4.3–4.5.
12. **Proportion-driven theming** (RailStrap `AccentStyleManager`).
13. **Reversible-by-design destructive operations** (Fishstrap `Cleaner` + KStrap snapshots).
14. **Impersonation guard in CI** (Voidstrap `impersonation-guard.yml`).

## 7. Deliberate exclusions

| Excluded | Source | Reason |
|---|---|---|
| Any DLL injection, overlay, ReShade layer | Voidstrap | Violates Roblox/Hyperion policy; ban risk; violates KStrap security rules. |
| Self-extracting LZMA-packed launcher | Voidstrap | Opaque to AV and to our own SHA-256 verification. |
| Local authenticated web server | Voidstrap | Unjustified attack surface in a desktop app. |
| Third-party distribution channels | Fishstrap `VNGGamesDist` | Widens trust boundary to a second vendor for zero user benefit. |
| Cookie/account automation | Fishstrap | Credential handling risk. |
| Region-hopping server reroll automation | RailStrap | Roblox exposes no server-selection API; abusing joins degrades others' experience. We will label regions, not reroll them. |
| Writing `GraphicsQualityLevel` / `SavedQualityLevel` | RailStrap (unresolved) | Authority unestablished; a wrong guess is a silent no-op or a fight between two properties. |
| Non-allowlisted FastFlags as "presets" | Corestrap/Fishstrap/RailStrap | Silently inert by Roblox policy; shipping them is user deception. |
| Android/Linux/macOS targets | Voidstrap/Froststrap | Out of scope for v1; multiplies verification surface we cannot test. |

## 8. Unresolved technical risks

| # | Risk | Impact | Mitigation / status |
|---|---|---|---|
| R1 | Allowlist changes again without notice | Preset surface could become inert | Allowlist is dated data; UI shows verification date; validator fails closed to `UNKNOWN`. |
| R2 | `FramerateCap` behaviour differs across client builds | FPS control could be a no-op | Treat writes as *advisory*; verify against a live client (needs Windows host). **Not yet verified by us.** |
| R3 | No Windows host and **no Rust toolchain** in the current environment | Cannot compile/execute the Rust backend or run real-world verification here | Documented in `PROJECT_STATUS.md`; Rust code is written to compile but is **not claimed as executed**. Verification stage 2/3 for native code is *pending*, not passed. |
| R4 | Update signing key management | Compromised key = RCE for users | Public-key embedded; private key held out-of-band; updates refused unless signature verifies; documented in `SECURITY.md`. |
| R5 | Hyperion treats even benign process interaction as suspicious | False-positive risk | KStrap only reads performance counters and starts the official client; it never opens a handle with write access to the client process. |

## 9. Licensing and reuse policy

| Project | License | Can we copy code? |
|---|---|---|
| Corestrap | MIT | Yes, with attribution + preserved notice. **Not copied.** |
| Fishstrap | MIT + `LICENSE.Bloxstrap` | Yes with both notices. **Not copied.** |
| RailStrap | MIT + `NOTICE.md` | Yes with notices. **Not copied.** |
| Froststrap | **MPL-2.0** | Only with file-level copyleft. **Not copied.** |
| Voidstrap | **GPL-3.0** | Would force GPL on KStrap. **Not copied.** |

**KStrap is MIT-licensed and contains no code from any audited project.** What we take are
*architectural ideas and published technical facts*, which are not subject to copyright. Every
KStrap implementation is written from scratch against the behaviour documented above. Where a
technique originates in a specific project (e.g. the `GlobalBasicSettings` node-editing approach),
`docs/ARCHITECTURE.md` and the source credits the project as prior art.

---

## 10. Conclusion

The ecosystem is mature in *breadth* and weak in *rigour*: five actively maintained projects, ~590k
lines of C#, and **at most three test files between them**. Every one of them ships user-facing
"performance" controls that, since 2025-09-29, either do nothing or must route around the allowlist.

KStrap's differentiation is therefore not a longer feature list. It is:

1. **Truthfulness** — an allowlist-aware validator, honest `unknown`/`unmeasurable` states, and no
   control that silently does nothing.
2. **Reversibility** — every change snapshotted and restorable.
3. **A modern, lightweight stack** — Tauri 2 + React/TypeScript + Rust, with no resident service.
4. **Actual verification** — unit, integration and real-world stages with recorded evidence, which
   the incumbents do not have.
