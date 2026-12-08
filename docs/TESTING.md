# KStrap — Testing, with evidence

**Last updated:** 2026-12-08
**Rule this document obeys:** a test is reported as passing only if it was executed in this
environment, with the command and its real result recorded. Anything not run is marked **NOT RUN**.

---

## 1. Environment under test

| Property | Value |
|---|---|
| OS | Debian GNU/Linux 12 (bookworm), kernel 6.1 |
| Architecture | x86_64 |
| Node | v22.22.3 |
| npm | 10.9.8 |
| Rust toolchain | **absent** (`cargo`/`rustc` not installed; `static.rust-lang.org` unreachable) |
| Windows host | **none** |
| Roblox installation | **none** |

This environment can fully verify the TypeScript frontend and nothing about the native layer's
runtime behaviour. That limitation drives §3 and §5.

---

## 2. Stage 1 — Unit tests

### 2.1 Frontend (executed)

```
$ cd kstrap && npm test

 RUN  v2.1.9 /home/user/API/kstrap

 ✓ src/lib/__tests__/format.test.ts (22 tests) 20ms
 ✓ src/lib/__tests__/api.test.ts (7 tests) 11ms
 ✓ src/components/__tests__/MetricValue.test.tsx (8 tests) 61ms

 Test Files  3 passed (3)
      Tests  37 passed (37)
   Duration  2.20s
```

**Result: PASS (37 assertions across 3 files).**

What is actually covered, and why each matters:

| File | Coverage | Why it exists |
|---|---|---|
| `format.test.ts` | `formatMetric`, `formatMb`, `formatDuration`, `timeAgo`, `loadLevel`, `jitterLevel` | Pure formatting correctness, including null/NaN/negative boundaries. `loadLevel`/`jitterLevel` thresholds are the basis of every colour in the UI, so they are pinned. |
| `api.test.ts` | `isNative`, every command's no-backend behaviour, error normalisation, argument passing | Enforces the honesty rule at the boundary: with no backend, all seven sampled commands must reject with `unsupported` and **never** resolve with fabricated data. |
| `MetricValue.test.tsx` | Rendering of measured, null, undefined, NaN, Infinity, zero | The strongest single guarantee in the product: `0` and "not measured" render differently, and `NaN`/`Infinity` are never printed. |

Two notes on test quality, because it is easy to write tests that cannot fail:

- `distinguishes a real zero from a missing measurement` asserts both directions (that `0` shows `0`,
  and that `null` shows `Unavailable`). A component that rendered `Unavailable` for everything would
  pass neither.
- The `api.test.ts` suite asserts on `invoke.mock.calls[0][0]` and `[1]` rather than the whole call
  tuple, because Tauri's `invoke` takes a third `options` argument. An earlier version of this test
  asserted the whole tuple and **failed**, which is how the correct signature was discovered. The
  failure is preserved in the commit history rather than being papered over.

### 2.2 Rust (NOT RUN — written, unexecuted)

```
$ cargo test        # NOT RUN: no cargo in this environment
```

Rust unit tests are written and colocated with their modules. They have **not been compiled or
executed**, so their correctness is unverified. Counted by inspection:

| Module | Tests (by inspection) | Focus |
|---|---|---|
| `error.rs` | 4 | stable error codes; IO kind mapping |
| `security/hash.rs` | 8 | known SHA-256 vectors; case-insensitive compare; tamper detection |
| `security/allowlist.rs` | 14 | allowlist membership, `DFIntTaskSchedulerTargetFps` rejection, unknown-flag fail-closed, type validation |
| `security/paths.rs` | 11 | traversal, absolute paths, reserved names, executable extensions, containment |
| `security/update.rs` | 11 | canonical byte determinism, signature scope, refusal without a key, hash verification |
| `graphics/mod.rs` | 14 | XML parse, unknown-property tolerance, duplicate rejection, patch isolation, range validation |
| `hardware/mod.rs` | 9 | GPU JSON parsing incl. implausible VRAM, tier classification |
| `launcher/mod.rs` | 9 | argv construction, path-with-spaces, version-dir detection |
| `performance/mod.rs`, `guard.rs`, `profiles.rs` | 22 | deny-list, SafeAction round-trip, profile contents and cadence |
| `network/stats.rs`, `probe.rs`, `mod.rs` | 26 | loss/jitter maths, IPv4 literal validation, ping output parsing, recommendation logic |
| `mods/mod.rs`, `catalogue.rs` | 14 | manifest policy (DLL/traversal/assessment), empty catalogue honesty |
| `profiles/mod.rs` | 7 | snapshot capture, byte-exact restore, tampered-backup refusal |
| `database/mod.rs` | 8 | migration idempotency, table creation, history round-trip |
| `diagnostics/mod.rs` | 13 | path redaction, ring-buffer bound, log levels |
| `lib.rs` | 3 | forbidden-API scan, allowlist-gate presence |
| *(distributed across modules)* | 6 | duplicate allowlist entries, unvalidatable flag types, misc guards |
| **Total** | **179** (counted by `grep -c "#\[test\]"`) | |

**Result: NOT RUN. This is stage 1 incomplete.** `docs/PROJECT_STATUS.md` records the same.

---

## 3. Stage 2 — Integration tests

### 3.1 Frontend↔backend contract (executed, in part)

`api.test.ts` exercises the service layer against a stubbed `__TAURI_INTERNALS__`, covering:
structured error passthrough, unstructured error wrapping, and argument marshalling for
`launcher_launch`. **Result: PASS (3 of the 37 assertions).**

### 3.2 Rust integration (NOT RUN)

The Rust tests that need a filesystem (`paths.rs`, `profiles/mod.rs`, `graphics/mod.rs`,
`database/mod.rs`) use `tempfile` and are written as realistic integration tests rather than mocks.
They require `cargo test`.

**Result: NOT RUN.**

---

## 4. Static analysis (executed where the tool exists)

| Check | Command | Result |
|---|---|---|
| TypeScript strict typecheck | `npx tsc --noEmit` | **PASS** — 0 errors |
| Production build | `npm run build` | **PASS** — 67 modules, 248.80 kB JS / 75.90 kB gzip, 26.56 kB CSS |
| Dependency install integrity | `npm install` | **PASS** — 248 packages, 0 vulnerabilities reported |
| Rust formatting | `cargo fmt --check` | **NOT RUN** |
| Rust lints | `cargo clippy -- -D warnings` | **NOT RUN** |
| Rust dependency audit | `cargo audit` | **NOT RUN** |
| ESLint | `npm run lint` | **NOT RUN** — config not yet authored; `tsc` strict mode covers the type-level subset |

`tsconfig.json` enables `strict`, `noUnusedLocals`, `noUnusedParameters`, `noUncheckedIndexedAccess`
and `noFallthroughCasesInSwitch`. That combination caught four real defects during development
(two unused imports, a possibly-null dereference, and a missing `@types/node`), each fixed before
this report.

---

## 5. Stage 3 — Real-world tests (NOT RUN)

None of the following could be executed: there is no Windows host, no Roblox installation, and no
Rust toolchain in this environment. They are listed so the gap is explicit and trackable.

| ID | Test | Status |
|---|---|---|
| RW-1 | Clean install on Windows 10 22H2 | **NOT RUN** |
| RW-2 | Clean install on Windows 11 24H2 | **NOT RUN** |
| RW-3 | First launch, onboarding, DB creation | **NOT RUN** |
| RW-4 | Roblox detection across 2 installations | **NOT RUN** |
| RW-5 | Launch Player and Studio; verify argv | **NOT RUN** |
| RW-6 | Idle RSS measurement (target < 100 MB) | **NOT RUN** |
| RW-7 | Idle CPU with window focused / hidden | **NOT RUN** |
| RW-8 | Profile switch, then snapshot restore | **NOT RUN** |
| RW-9 | `FramerateCap` write, verified in a live client | **NOT RUN** — blocked on a Windows host |
| RW-10 | Mod install/uninstall round-trip | **NOT RUN** — catalogue empty by design |
| RW-11 | Network diagnostics on Ethernet and Wi-Fi | **NOT RUN** |
| RW-12 | Update with a bad signature is refused | **NOT RUN** |
| RW-13 | Crash recovery; logs survive restart | **NOT RUN** |
| RW-14 | Uninstall leaves no orphans | **NOT RUN** |
| RW-15 | Behaviour on 4 GB / 8 GB / 16 GB machines | **NOT RUN** |

---

## 6. Honest summary of the three-verification rule

| Stage | Status |
|---|---|
| 1 — Unit | **Partially satisfied.** Frontend: executed and passing. Rust: written, never executed. |
| 2 — Integration | **Partially satisfied.** Frontend contract tests pass; Rust integration tests unrun. |
| 3 — Real-world | **Not started.** Requires Windows hardware and a Rust build. |

The rule is **not** met. The brief requires that a test never be reported as passing unless it was
executed; this document follows that instruction literally rather than declaring victory.

### To close the gap

1. Provision a machine or CI runner with Rust ≥ 1.77 and run `cargo fmt --check`,
   `cargo clippy -- -D warnings`, `cargo test`. Fix everything they surface. The borrow-checker and
   `#[allow(dead_code)]` issues that exist in unexecuted code will appear here.
2. Build on Windows (`npm run tauri build`) and execute RW-1 … RW-15, recording timings and RSS.
3. Only then mark stages 1–3 complete in `PROJECT_STATUS.md`.
