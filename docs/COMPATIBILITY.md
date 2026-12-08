# KStrap — Roblox Compatibility

**Last verified:** 2025-09-29 (FastFlag allowlist)
**Related:** [`SECURITY.md`](SECURITY.md) · [`REPOSITORY_RESEARCH.md`](REPOSITORY_RESEARCH.md)

This document is the single source of truth for **what KStrap is allowed to change inside a
Roblox installation**, and why. Every entry carries a confidence level. Nothing here is a guess
presented as a fact.

---

## 1. Confidence levels

| Level | Meaning |
|---|---|
| **Verified** | Confirmed against a primary Roblox source, or reproduced on a live client, and recorded with a date. |
| **Advisory** | Uses an officially supported mechanism, but KStrap has not independently confirmed the effect on the current client build. The UI labels it as such. |
| **Unverified** | The ecosystem has not established the behaviour. **No control is offered.** Shown for transparency only. |

## 2. The September 2025 allowlist

On **2025-09-29**, Roblox announced an allowlist for local client configuration. Only flags named in
that list are read from `ClientAppSettings.json`; every other flag is **silently ignored**, with no
account penalty. Roblox stated the list may change at any time.

**Consequences KStrap is built around:**

- The most-copied flag in Roblox history, `DFIntTaskSchedulerTargetFps`, **no longer works**.
- Any launcher that writes arbitrary flags writes settings that do nothing while implying they work.
- Therefore KStrap **refuses** to write a flag it cannot classify as allowed. The gate is
  `src-tauri/src/security/allowlist.rs`; there is no bypass.

### 2.1 Allowlisted flags KStrap will write — **Verified**

| Flag | Type | Group |
|---|---|---|
| `DFIntCSGLevelOfDetailSwitchingDistance` | int | geometry |
| `DFIntCSGLevelOfDetailSwitchingDistanceL12` | int | geometry |
| `DFIntCSGLevelOfDetailSwitchingDistanceL23` | int | geometry |
| `DFIntCSGLevelOfDetailSwitchingDistanceL34` | int | geometry |
| `FFlagHandleAltEnterFullscreenManually` | bool | rendering |
| `DFFlagTextureQualityOverrideEnabled` | bool | rendering |
| `DFIntTextureQualityOverride` | int | rendering |
| `FIntDebugForceMSAASamples` | int | rendering |
| `DFFlagDisableDPIScale` | bool | rendering |
| `FFlagDebugGraphicsPreferD3D11` | bool | rendering |
| `FFlagDebugSkyGray` | bool | rendering |
| `DFFlagDebugPauseVoxelizer` | bool | rendering |
| `DFIntDebugFRMQualityLevelOverride` | int | rendering |
| `FIntFRMMaxGrassDistance` | int | rendering |
| `FIntFRMMinGrassDistance` | int | rendering |
| `FFlagDebugGraphicsPreferVulkan` | bool | rendering |
| `FFlagDebugGraphicsPreferOpenGL` | bool | rendering |
| `FIntGrassMovementReducedMotionFactor` | int | interface |

(18 player-scoped entries, matching the announcement's 4 geometry + 13 rendering + 1 interface.
The Rust test `the_announced_list_has_eighteen_entries` pins this count so a drift forces review.)

### 2.2 Known-inert flags KStrap refuses — **Verified**

| Flag | Why refused |
|---|---|
| `DFIntTaskSchedulerTargetFps` | Not allowlisted. The classic FPS unlocker; dead since Sept 2025. |
| `FFlagTaskSchedulerLimitTargetFpsTo2402` | Not allowlisted. |
| `FFlagGameBasicSettingsFramerateCap5` | Not allowlisted. |
| `DFIntDebugFRMQualityLevel` | Superseded by the `…Override` variant. |
| `FFlagDisablePostFx` | Not allowlisted. |

These are listed in the UI with an explanation, so a user who is looking for "the FPS flag" finds out
why it is absent instead of assuming a bug.

### 2.3 Studio

Roblox has stated that **Studio is exempt** from the allowlist. KStrap therefore classifies
`SF*`-prefixed flags as `StudioOnly` and refuses to write them into *player* settings, while
acknowledging they would work for Studio.

---

## 3. Frame rate — the `GlobalBasicSettings_13.xml` path

| Property | Status | Notes |
|---|---|---|
| `FramerateCap` (`<int>`) | **Advisory** | Read and written in `%LocalAppData%\Roblox\GlobalBasicSettings_13.xml`. The allowlist does not apply to this file. A real client has been observed with this at `240`, which we treat as the practical UI ceiling. **KStrap has not verified this on a live client in this environment**, so the control is labelled *advisory*. |
| `PerformanceStatsVisible` (`<bool>`) | **Advisory** | Toggles Roblox's own Shift+F5 overlay. Same caveat. |

### Why this is the right mechanism

It is Roblox's own settings file, in Roblox's own format, read by the client for its own purposes.
KStrap edits **only the named `<Properties>` child nodes it owns**, via a parse → patch → re-serialise
that preserves every other node. It never regenerates the document, and it refuses entirely if the
file does not contain exactly one `UserGameSettings` item.

### Safety rules for this file (enforced in code)

1. Parse before writing; if the structure is not recognised, return `unsupported` and change nothing.
2. Snapshot the original bytes before the first write.
3. Write to a temporary file and rename, so a crash cannot truncate the real file.
4. Reject `FramerateCap` values outside 30–1000.
5. Restore writes the recorded bytes back; it never regenerates the file.

---

## 4. What KStrap will never touch — **Verified exclusions**

| Target | Reason |
|---|---|
| `GraphicsQualityLevel` / `SavedQualityLevel` | **Unverified.** Two properties plausibly both mean "quality"; which one the client treats as authoritative has not been established. Writing the wrong one is a silent no-op. No control is offered. |
| The client executable | Read for health checks only. Never written, patched or resigned. |
| Client process memory | Never opened for writing. No `WriteProcessMemory`, `CreateRemoteThread`, `SetWindowsHookEx`, `QueueUserAPC`, `VirtualAllocEx`. A test in `lib.rs` asserts these strings never appear in the source. |
| Anti-cheat / Hyperion-adjacent surfaces | Out of scope by policy. |
| Authentication, cookies, sessions | Never handled. |
| Server selection | Roblox provides no API for choosing a server's region. KStrap will label a region if derivable; it will not reroll servers. |

---

## 5. Latency — what is measurable

| Layer | Measurable? | Method |
|---|---|---|
| Local gateway | **Yes** | ICMP to the gateway from the routing table. |
| Internet endpoint | **Yes** | ICMP to anycast endpoints (`1.1.1.1`, `8.8.8.8`). |
| Roblox game server | **No** | Roblox datacenters discard ICMP and expose no listening TCP port. |

Because the third row is unobtainable from outside the client, KStrap:

- reports that layer as explicitly unavailable, with the reason, rather than showing a blank or a
  fabricated number;
- offers the honest fallback — enabling Roblox's own overlay, which measures the client's real
  round-trip time from inside the process;
- makes no claim that DNS changes reduce in-game ping.

---

## 6. Supported platforms

| Platform | Status |
|---|---|
| Windows 11 (all builds) | **Target.** Build 22000+. |
| Windows 10 22H2 (19045) | **Target.** |
| Windows 10 2004+ (19041) | **Target** — minimum supported build. |
| Windows 10 < 19041 | **Unsupported.** WebView2 and API availability; the UI reports it as a health warning. |
| Windows 8.1 and older | **Unsupported.** |
| Linux / macOS | Not targeted for v1. The code has `#[cfg]` fallbacks so it compiles, but nothing on those platforms is verified. |

## 7. Reviewing this document

The allowlist will drift. When it does:

1. Update `ALLOWED` / `KNOWN_DISALLOWED` in `security/allowlist.rs`.
2. Update `VERIFIED_ON` — the UI displays this date verbatim.
3. Update §2 of this document in the same commit.
4. Add a test if the size of the list changed (`the_announced_list_has_nineteen_entries` will fail,
   which is intentional: it forces a reviewer to look).

A stale allowlist is a correctness bug, not a cosmetic one.
