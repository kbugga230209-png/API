# KStrap — Project Status

**Last updated:** 2026-12-08
**Branch:** `arena/b7b6a606-api`
**Location in repo:** `kstrap/` (self-contained; does not touch the existing Rojo/Luau tree)

---

## ⚠️ Read this first: what "done" means here

This project is being built inside a **Linux** sandbox with **no Rust toolchain** and **no Windows
host**. That has two hard consequences, and this document will not paper over them:

1. **The Rust backend cannot be compiled or executed here.** It is written to compile and is
   structured for `cargo test`, but "compiles and passes `cargo test`" has **not** been observed in
   this environment. Verification stage 1 for Rust is **PENDING**, not passed.
2. **Real-world verification (stage 3) is impossible here.** Anything requiring Windows hardware —
   Roblox detection, launching, RSS measurement, mod install, update signing — is **PENDING**.

The frontend (TypeScript) *is* fully verifiable here, and it is: typecheck, unit tests, build.

Where a row below says **PENDING**, it means exactly that. Nothing is marked complete that was not
executed.

---

## 1. Phase 0 — Research · ✅ COMPLETE

| Deliverable | Status | Evidence |
|---|---|---|
| Verify all 5 repository URLs | ✅ | `git ls-remote` on all five, all resolved |
| Clone and measure all five | ✅ | 367–2,790 files each; figures in research §2 |
| Inspect architecture per repo | ✅ | research §3.1–3.5, each citing specific files |
| Inspect FastFlag implementations | ✅ | Corestrap `FastFlagManager.cs`; Fishstrap/Froststrap warning flows; RailStrap `GlobalSettingsManager.cs` |
| Inspect install/update mechanisms | ✅ | Corestrap `Deployment.cs` + `Bootstrapper.cs`; Froststrap `backend/Cargo.toml` |
| Inspect process management | ✅ | `LaunchHandler.cs`, `Bootstrapper.cs` launch paths |
| Inspect mod systems | ✅ | Corestrap `ModsPage`, Froststrap `modgenerator`, `ModType`/`ModTarget` |
| Inspect network functionality | ✅ | RailStrap `ServerPing.cs`, `ServerRegion.cs` |
| Inspect Rust native crates | ✅ | Voidstrap `native/*` (11 crates), Froststrap `backend/*` (5 crates) |
| Inspect CI, tests, security policies | ✅ | 24 workflows enumerated; test counts measured; Voidstrap `SECURITY.md` |
| Licences checked | ✅ | MIT ×3, MPL-2.0 ×1, GPL-3.0 ×1 — research §9 |
| Roblox client restrictions investigated | ✅ | Primary source + 2 independent corroborations — research §4 |
| Feature comparison matrix | ✅ | research §5 |
| `docs/REPOSITORY_RESEARCH.md` | ✅ | written |
| `docs/ARCHITECTURE.md` | ✅ | written |
| `docs/SECURITY.md` | ✅ | written |

**Not claimed:** exhaustive line-by-line reading of all ~590k lines of C# across the five repos. The
research document states precisely which areas were opened and which were excluded (generated
output, vendored UI libraries, non-Windows platform layers).

---

## 2. Phase 1 — Foundation · ◐ MOSTLY COMPLETE

| Item | Status | Notes |
|---|---|---|
| Tauri 2 project scaffold | ✅ | `kstrap/src-tauri/` |
| React + TS + Vite frontend | ✅ | builds and typechecks here |
| Tailwind design tokens | ✅ | graphite/charcoal/electric-red system |
| Navigation, 10 pages | ✅ | all routes render |
| Typed React↔Rust service layer | ✅ | single `invoke` site in `services/api.ts` |
| SQLite schema + migrations | ✅ code / ⏳ runtime | `cargo test` pending (no toolchain) |
| Structured logging | ✅ code / ⏳ runtime | same |
| Hardware detection | ✅ code / ⏳ runtime | `sysinfo` + WMI; needs Windows to verify |
| Roblox detection | ✅ code / ⏳ runtime | needs Windows |
| Rust unit tests written | ✅ | validators, XML editing, guards |
| Rust tests **executed** | ⏳ PENDING | no `cargo` in this environment |
| Frontend unit tests executed | ✅ | see §5 |
| Frontend typecheck | ✅ | `tsc --noEmit` clean |
| Frontend production build | ✅ | `vite build` |

## 3. Phases 2–6

| Phase | Status |
|---|---|
| 2 — Launcher workflow | ◐ implemented, unverified on Windows |
| 3 — Performance engine | ◐ implemented, unverified on Windows |
| 4 — Graphics Studio + Mod Center | ◐ implemented, unverified on Windows |
| 5 — Network Lab | ◐ implemented, gateway/internet layers are real; Roblox-server layer is deliberately *not measured* (see research §3.5) |
| 6 — QA and release | ⛔ BLOCKED: needs a Windows build host and a signing key |

---

## 4. What is deliberately not built

| Item | Reason |
|---|---|
| DLL injection / overlays | Security policy S1; ban risk. Not a roadmap item. |
| Roblox process memory modification | S2. Not a roadmap item. |
| Non-allowlisted FastFlag writing | Roblox ignores them; writing them is user deception. |
| `GraphicsQualityLevel` / `SavedQualityLevel` controls | Authority unresolved (research §3.5). Shown as *unverified*, no control. |
| Server region reroll | No supported API; degrades other players. |
| Telemetry / analytics | Not wanted; also violates the local-first principle. |
| Auto-terminating arbitrary processes | Guard denies it; user approval required per action. |
| Android/Linux/macOS | Out of scope for v1. |

---

## 5. Verification evidence log

Commands are run from `kstrap/`. Real output is recorded in [`TESTING.md`](TESTING.md).

| # | Check | Stage | Result |
|---|---|---|---|
| V1 | `npm run typecheck` | 1 | ✅ clean |
| V2 | `npm test` (vitest) | 1 | ✅ see TESTING.md for counts |
| V3 | `npm run build` | 1 | ✅ built |
| V4 | `cargo test` | 1 | ⏳ **not run** — no Rust toolchain in this sandbox |
| V5 | `cargo clippy -- -D warnings` | 1 | ⏳ **not run** |
| V6 | `npm audit` / `cargo audit` | – | ⏳ pending |
| V7 | Real Windows install/launch | 3 | ⏳ **not run** — no Windows host |
| V8 | RSS / CPU measurement | 3 | ⏳ **not run** |

**Honesty note on the three-verification rule:** stage 1 is genuinely executed for the frontend and
genuinely *not* executed for Rust. Stage 2 is partially executed (mocked-invoke integration tests in
vitest). Stage 3 is **entirely pending**. The rule is not satisfied yet, and this document does not
claim otherwise.

---

## 6. Known risks carried forward

| # | Risk | Owner action needed |
|---|---|---|
| R1 | Rust code uncompiled | provide Rust toolchain or a Windows/CI runner |
| R2 | `FramerateCap` unverified against a live client | verify on Windows; keep control labelled *advisory* until then |
| R3 | Allowlist will drift | update `security/allowlist.rs` + its `VERIFIED_ON` date; UI shows the date |
| R4 | No signing key | generate Ed25519 key out-of-band; wire into release pipeline |
| R5 | AV false positives | sign releases; never pack the binary |

## 7. Next actions (in order)

1. Run `cargo fmt --check`, `cargo clippy -- -D warnings`, `cargo test` on a machine with Rust; fix
   everything they surface.
2. Run the app on Windows 10 22H2 and Windows 11: verify detection, launch, RSS.
3. Verify `FramerateCap` on a live client; promote the control from *advisory* only if it works.
4. Generate the release signing key; enable the signed-update path.
5. Only then mark stage 3 started.
