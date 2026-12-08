# KStrap

A Roblox launcher and performance environment for Windows 10/11, built for low-end hardware.

**Status: Phase 1 complete, Phases 2–5 scaffolded. Nothing below is claimed as verified on Windows
until `docs/TESTING.md` says so.** Read [`docs/PROJECT_STATUS.md`](../docs/PROJECT_STATUS.md) first.

---

## What makes KStrap different

Every existing open-source Roblox launcher ships "performance" controls that, since Roblox introduced
its FastFlag allowlist on **2025-09-29**, mostly do nothing — including the famous
`DFIntTaskSchedulerTargetFps` FPS unlocker. The five projects audited in
[`docs/REPOSITORY_RESEARCH.md`](../docs/REPOSITORY_RESEARCH.md) contain ~590,000 lines of C# and at
most three test files between them.

KStrap is organised around four commitments instead of a longer feature list:

1. **Truthfulness.** A FastFlag is only written if Roblox's published allowlist contains it; otherwise
   it is refused with an explanation. Frame rate goes through the client's own settings file, not a
   dead flag. A metric that could not be measured renders as *Unavailable*, never as `0`. Roblox
   server latency is reported as **not measurable**, because Roblox datacenters drop ICMP.
2. **Reversibility.** Every change outside KStrap's own folder is snapshotted first and can be
   restored byte-for-byte.
3. **A lightweight stack.** Tauri 2 + Rust + React/TypeScript. No resident service; no timer exists
   while the window is hidden.
4. **Actual tests.** 37 frontend assertions execute in this environment. The Rust suite is written but
   **has not been compiled** — stated plainly rather than glossed over.

## What it will never do

No DLL injection. No overlay. No process-memory writes. No client patching. No unallowlisted flags.
No disabling Defender or Windows services. These are enforced in code (see
[`docs/SECURITY.md`](../docs/SECURITY.md)) and asserted by a CI job.

## Layout

```
kstrap/
├── src/                  React + TypeScript frontend (10 pages)
├── src-tauri/src/        Rust backend
│   ├── commands/         the entire privileged surface
│   ├── security/         hashing, path containment, allowlist, update signing
│   ├── graphics/         GlobalBasicSettings editing + allowlist-backed settings
│   ├── performance/      sampling, profiles, the destructive-action guard
│   ├── network/          layered diagnostics (honest about what is unmeasurable)
│   ├── launcher/         detection, health, launch
│   ├── mods/             manifest policy + bundled catalogue
│   ├── profiles/         snapshot capture and byte-exact restore
│   ├── hardware/         CPU/RAM/GPU/disk/OS + tier recommendation
│   ├── diagnostics/      redacting log ring buffer
│   └── database/         SQLite schema and migrations
└── docs/                 see the ../docs folder
```

## Development

```bash
cd kstrap
npm install
npm run dev          # frontend in browser (preview mode: metrics show as Unavailable)
npm test             # 37 unit + contract tests
npm run typecheck    # strict tsc
npm run build
```

The desktop build needs a Windows host with Rust ≥ 1.77:

```bash
npm run tauri dev
npm run tauri build
```

## Documentation

| Document | Contents |
|---|---|
| [REPOSITORY_RESEARCH.md](../docs/REPOSITORY_RESEARCH.md) | Audit of Corestrap, Fishstrap, Froststrap, Voidstrap, RailStrap |
| [ARCHITECTURE.md](../docs/ARCHITECTURE.md) | Module design, data model, technology decisions |
| [SECURITY.md](../docs/SECURITY.md) | Threat model, the Roblox boundary, permissions |
| [COMPATIBILITY.md](../docs/COMPATIBILITY.md) | Every setting KStrap may change, with a confidence level |
| [PERFORMANCE.md](../docs/PERFORMANCE.md) | Targets and the measurement protocol that has not run yet |
| [TESTING.md](../docs/TESTING.md) | What was executed, what was not, and why |
| [PROJECT_STATUS.md](../docs/PROJECT_STATUS.md) | Honest phase-by-phase status |

## Licence

MIT. KStrap contains no code from any audited project; see research §9. Independent project, not
affiliated with Roblox Corporation.
