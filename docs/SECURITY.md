# KStrap — Security Model

**Version:** 1.0 · **Scope:** KStrap desktop app for Windows 10/11
**Related:** [`ARCHITECTURE.md`](ARCHITECTURE.md) · [`REPOSITORY_RESEARCH.md`](REPOSITORY_RESEARCH.md)

---

## 1. Threat model

### Assets we protect
1. The user's Roblox account and standing (the highest-value asset; nothing we do may risk it).
2. The user's Roblox installation's integrity.
3. The user's local files outside KStrap's own data directory.
4. The user's machine, via the updater (a compromised update is remote code execution).

### Adversaries
| Adversary | Capability | Relevant control |
|---|---|---|
| Malicious "mod" author | publishes a mod manifest with a DLL or a traversal path | mod manifest validation, path allow-list, SHA-256, no-executable rule |
| Network attacker | MITM on update or deployment traffic | TLS + Ed25519 signature over manifest; content-asserted deployment responses |
| Fake download site | impersonates KStrap distribution | signing, published fingerprints, impersonation notice (§7) |
| Local attacker | writes to KStrap's data dir | we do not claim to defend against an attacker with the user's own privileges; documented limitation |
| Roblox anti-cheat (by design, not an adversary) | treats process tampering as hostile | we never open the client with write access, never inject, never patch |

### Explicit non-goals
- KStrap is not an anti-cheat bypass and will not become one.
- KStrap does not defend against a user who is already running as administrator and deliberately
  modifies its files.

## 2. The Roblox boundary — hard rules

These are not guidelines. They are enforced by code that refuses the operation, and by tests.

| # | Rule | Enforcement |
|---|---|---|
| S1 | **Never inject a DLL into any process.** | No code path uses `CreateRemoteThread`, `SetWindowsHookEx`, `QueueUserAPC`, `WriteProcessMemory`, or a module-loading API. `grep`-verifiable; CI check. |
| S2 | **Never modify Roblox process memory.** | We open the client at most with `PROCESS_QUERY_LIMITED_INFORMATION` for counters. No write access is ever requested. |
| S3 | **Never modify, patch or resign a Roblox binary.** | The launcher executes the official executable; it never writes to it. Health checks *read* hashes only. |
| S4 | **Never write an unallowlisted FastFlag.** | `security::allowlist` is the single gate; no command accepts a raw flag name from the frontend. |
| S5 | **Never ship or download an executable mod.** | Mod manifests cannot name `.exe`/`.dll`/`.sys`/`.scr`/`.bat`/`.ps1`; the installer rejects them. |
| S6 | **Never bypass authentication or platform security.** | No credential handling, no cookie automation, no session manipulation. |
| S7 | **Never disable Defender, Security Center, or OS services.** | `performance::guard` refuses these targets outright (see §3). |

### Why the boundary sits here

The research (§4) established that after **2025-09-29** Roblox only recognises allowlisted flags set
locally, and that attempting a non-allowlisted flag is **ignored with no account penalty**. That
means the legitimate surface is well-defined: *allowlisted flags, the official settings file, and the
client's own settings XML*. Everything else — DLL injection, overlays, memory patching — is the
category Roblox actively targets, and it is where the ban risk lives. KStrap therefore gets its
performance value from **honest, reversible, supported** levers and from **measurement**, not from
client modification.

## 3. Destructive-action guard

`performance::guard::is_protected(name, path)` returns `true` — and the action is refused with an
explanation rather than an error dialog — for:

- any process whose path contains `System32`, `SysWOW64`, or `WinSxS`;
- `MsMpEng.exe`, `MpDefenderCoreService.exe`, `NisSrv.exe`, `SecurityHealthService.exe`,
  `smartscreen.exe`, `Sense*`, `WinDefend`;
- `explorer.exe`, `dwm.exe`, `csrss.exe`, `wininit.exe`, `winlogon.exe`, `services.exe`, `lsass.exe`,
  `smss.exe`, `svchost.exe`;
- any process not owned by the current user, unless the user has explicitly elevated and confirmed;
- anything in a deny-list loaded from `performance::guard::DENY`.

There is no "force" flag. A user who wants a process killed can use Task Manager; KStrap will not do
it for them.

## 4. Filesystem safety

All writes outside `%APPDATA%\KStrap` go through `security::paths::resolve_within(root, relative)`:

1. Reject absolute inputs and any path containing `..` (after normalisation, not before — so
   `a/../../b` is caught).
2. Canonicalise the parent of the target and require it to start with the canonicalised allowed root.
3. Reject reparse points / symlinks in the resolved path components (prevents junction escapes).
4. Reject paths whose extension is on the mod executable deny-list, for any mod-sourced write.

Every such write is preceded by a byte snapshot (§8 of ARCHITECTURE). If the write fails halfway, the
snapshot is restored.

## 5. Update integrity

```
release manifest (JSON)  ──signed──►  Ed25519(priv, manifest)
                                        │
user's KStrap ──fetch──► manifest + sig ─┴─► verify with embedded pubkey
                                              │ ok
                                              ▼
                                    download artifact → SHA-256 must match manifest
                                              │ ok
                                              ▼
                                    apply update (atomic swap + restart)
```

- The public key is embedded in the binary. The private key is **not** in this repository and never
  will be.
- **No signature, no update.** There is no "allow unsigned" setting, not even a hidden one.
- If signature verification fails, the app reports `integrity` and continues running the current
  version. It never downgrades silently.
- Updates are applied by writing to a new file and atomically replacing, keeping the previous binary
  as `KStrap.exe.bak` for manual rollback.

**Current status:** the verification code and key plumbing exist; the production key has not been
generated, so **release signing is not yet active**. `PROJECT_STATUS.md` records this honestly and the
app shows "unsigned development build" rather than implying it is signed.

## 6. Supply chain

| Control | Implementation |
|---|---|
| Dependency auditing | `cargo audit` + `npm audit` in CI; advisory failures block release |
| Lockfiles committed | `Cargo.lock` and `package-lock.json` are versioned |
| No post-install scripts | npm installs with `--ignore-scripts` in CI |
| Minimal feature flags | `windows-sys`/`windows` crates enable only the features used |
| Vendoring policy | no vendored third-party source trees; no forked dependencies |
| Licence provenance | `THIRD-PARTY-NOTICES.md` generated from `cargo metadata`; SPDX headers on every source file |
| No code from copyleft projects | see research §9 — nothing copied from Froststrap (MPL) or Voidstrap (GPL) |

## 7. Distribution and impersonation

Following Voidstrap's `impersonation-guard.yml` idea: KStrap publishes, in the repository root and in
the app's About page, the **only** legitimate download locations and the **SHA-256 of each released
artifact**. Users are told that any other site offering a KStrap download is not us. The app's About
page shows its own build hash so a user can compare.

## 8. Logging and privacy

- Logs are structured JSON lines in `%APPDATA%\KStrap\logs\`, rotated at 5 MB × 5 files.
- Logs record: timestamps, command names, error codes, durations, file paths *within* KStrap's data
  directory, and the Roblox version string.
- Logs **never** record: usernames, home-directory paths containing a username, Roblox session
  tokens, cookies, IP addresses, or the contents of user files.
- Path redaction replaces `C:\Users\<name>\` with `%USERPROFILE%\` before writing.
- **Zero network egress by default.** There is no telemetry endpoint. Crash reporting is a local file
  the user can choose to export; nothing is transmitted.
- The only outbound requests KStrap ever makes: Roblox deployment/version endpoints (Phases 2+),
  fixed anycast IPs for network diagnostics (only while the Network Lab page is open, at the user's
  explicit action), and the update check (on demand, or at most once per launch, and disableable).

## 9. Permission model (Tauri capabilities)

`src-tauri/capabilities/default.json` grants:

```json
{ "identifier": "core:default" },
{ "identifier": "core:window:allow-start-dragging" },
{ "identifier": "core:event:default" }
```

Deliberately **absent**: `shell:allow-execute`, `shell:allow-open`, `fs:*` (frontend has no filesystem
access at all), `http:*` (all HTTP happens in Rust), `process:*`.

The consequence: even if an XSS existed in the frontend, it could only call the typed commands below —
none of which accept a command line, a URL to fetch, or an arbitrary path.

## 10. Command surface (the complete attack surface)

| Command | Accepts | Validates | Can it write outside KStrap's data dir? |
|---|---|---|---|
| `hardware_snapshot` | – | – | no |
| `launcher_scan` | – | – | no |
| `launcher_launch` | `GameTarget` enum | exe verified in a version dir | no (spawns only) |
| `performance_snapshot` | – | – | no |
| `performance_apply_profile` | `ProfileKind` enum | guard deny-list per action | yes — with snapshot |
| `graphics_read` | – | – | no |
| `graphics_apply` | typed struct, enum values | allowlist gate, XML structure check | yes — with snapshot |
| `graphics_restore` | snapshot id (u64) | id must exist | restores only |
| `mods_list` | – | – | no |
| `mods_install` | manifest slug from **bundled catalogue only** + hash | full manifest validation | yes — assets only, with snapshot |
| `mods_uninstall` | installed mod id | must be installed | restores only |
| `network_diagnose` | `DiagKind` enum | fixed endpoint list | no |
| `profiles_*` | enums / ids | transactional apply | with snapshot |
| `diagnostics_export` | – | redaction applied | writes one file, user-chosen via dialog |

Note that **no command takes a free-form path from the frontend**. Where a path is needed (mod
catalogue, backups), Rust derives it from its own configuration.

## 11. Vulnerability disclosure

Report privately via GitHub Security Advisories on the KStrap repository ("Report a vulnerability"
under the Security tab). Do not open a public issue for a vulnerability. Include affected version,
impact, and reproduction steps. Supported versions: latest release only. Issues in Roblox itself
belong to Roblox's bug bounty programme.

## 12. Known limitations (stated, not hidden)

1. **Local attacker.** An attacker with the user's own privileges can modify KStrap's config and
   backups. We do not claim protection against that.
2. **WebView2 is a shared system component.** We harden it (no remote content, CSP, no `fs`), but we
   do not control its patching.
3. **Signature enforcement is implemented but not yet provisioned** with a production key.
4. **Antivirus false positives.** KStrap spawns and inspects processes, which some AV heuristics
   dislike. We mitigate by never packing/obfuscating the binary, publishing hashes, and signing
   releases once the key exists.
5. **We cannot verify `FramerateCap` behaviour on a live client in this environment.** Until that is
   verified on Windows hardware, the frame-rate control is labelled *advisory* in the UI.
