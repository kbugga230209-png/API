# Content sources

Every claim in the portfolio, and where it comes from. Captured **30 November 2026**. Anything not listed here is not on the site.

## Account

| Claim | Source |
|---|---|
| Name "Kush" | Provided by the owner |
| GitHub login `kbugga230209-png`, 7 public repositories, account created 1 Mar 2026 | `gh api user`, GraphQL `user.repositories` |
| 71 contributions · 59 commits · 4 pull requests · 7 repositories created · 12 active days · 0 restricted | GraphQL `viewer.contributionsCollection` (`scripts/fetch-github.mjs` → `src/data/github.json`) |
| Contribution calendar (12 days, Mar–Nov 2026) | GraphQL `contributionCalendar` |
| Languages: HTML 112,473 B · Luau 32,830 B · JavaScript 22,208 B · CSS 6,708 B | `GET /repos/{owner}/{repo}/languages` summed over public repositories |
| 6 GitHub Pages sites, all with status `built` | `GET /repos/{owner}/{repo}/pages` |
| Discord handle `itz_crime_9` | Displayed publicly on the owner's own sites `Heaven` and `Heavenly-site`; included at the owner's request |

## DEADSHIFT — github.com/kbugga230209-png/API

| Claim | Source |
|---|---|
| Cooperative procedural survival horror for Roblox, 1–6 players, 100-mile highway, extraction at miles 45/75/100 | `docs/GDD.md` |
| Strict Luau types, protocol (10 C2S / 10 S2C channels, rate limits, replication 10 Hz / 2 Hz), schema validators | `src/shared/Types.luau`, `src/shared/Net/Protocol.luau`, `src/shared/Net/Schemas.luau`, `docs/TECH_SPEC.md` §4 |
| Milestone 1 merged — PR #2 (29 Nov 2026); World Asset Contract v1.0 merged — PR #3 (16 tags, 8 collision groups) | `gh pr view 2`, `gh pr view 3`, `docs/WORLD_ASSET_CONTRACT.md` |
| Milestone 2 open for review — PR #4: RunContext (9 slices, one writer each, copy-on-write, frozen manifest), Mulberry32/SplitMix32 PRNG, manifest validation, revisioned replication, 9 test suites; ~4,700 additions across 13 files | `gh pr view 4` (title, body, file list) |
| Milestones 3–8 not started | PR #4 "Scope Confirmation"; `docs/TECH_SPEC.md` §8 |
| Toolchain: Rojo 7.7.1, Selene 0.27.1, StyLua 2.0.2, luau-lsp 1.36.0 via Rokit | `rokit.toml`, `README.md` |
| Repository created 6 Nov 2026 | GitHub API |

## ThatMinecraft — github.com/kbugga230209-png/Heavenly-

| Claim | Source |
|---|---|
| Isometric voxel overworld, procedural terrain, day/night, crew profiles, inventory, leaderboard — single 36 KB `index.html`, ~20 KB inline JavaScript, no libraries | Repository file tree; `index.html` |
| Seed 9337 | `index.html` |
| Seven crew members | `index.html` (crew array: `.NotDarkSpirit`, `Gigafire22`, `KushXWhore`, `LifeIsALie_48`, `NOTXKUSHAL`, `NotySmasui`, `Pearl fr`) |
| ~12,000 polygon fills per frame → offscreen pre-render, one `drawImage` per frame, occlusion culling, 2-minute day, throttled sky writes | `README.md` ("The 100× part: the renderer"); `index.html` (`Offscreen`, `Occlusion`, `drawImage`) |
| Dialog semantics, `aria-pressed` slots, Escape to close, reduced-motion static scene, mobile bottom sheet | `README.md`; `index.html` (`role="dialog"`, `aria-pressed`, `prefers-reduced-motion`) |
| Live at `https://kbugga230209-png.github.io/Heavenly-/` | Pages API (`status: built`) |

## Heavenly Analyzer — github.com/kbugga230209-png/maxxing

| Claim | Source |
|---|---|
| MediaPipe Face Mesh, on-device, symmetry/jawline/eyes/skin metrics, tips keyed to the two lowest | `README.md`; `index.html` |
| Original bugs: photo erased on results, random scores, symmetry vs image centre, fabricated no-face output | `README.md` ("The bugs that mattered") |
| Deterministic landmark math against the jaw-derived midline; honest no-face state; labelled demo mode | `README.md`; `index.html` (`midline`, `Demo`) |
| Three.js (~600 KB) replaced by a 2 KB canvas particle field; lazy model load with 20 s timeout; paste upload; PNG score card; privacy badge | `README.md` |
| Live at `https://kbugga230209-png.github.io/maxxing/` | Pages API |

## AI Outfit Finder — github.com/kbugga230209-png/AiOutfit

| Claim | Source |
|---|---|
| Client-side rule engine: height, weight, style, budget, occasion, season → complete look with ₹ estimates | `README.md`; `app.js` (22 KB) |
| Original: four 1-byte backend files, inputs ignored, four hardcoded outfits, dead stylesheet | `README.md` ("What was broken") |
| 6 styles × 3 tiers × 5 slots (~90 items); occasion overrides (Interview → Formal, Gym → Gym); season detection; shuffle; copy; validation; `aria-live` | `README.md`; `app.js` |
| Live at `https://kbugga230209-png.github.io/AiOutfit/` | Pages API |

## Smaller builds

| Claim | Source |
|---|---|
| Heavenly Dossier (`Heavenly-site`): minimal one-pager, IntersectionObserver reveals, copy-Discord, visible without JS; the "Enter the Realm" button previously had no handler | `README.md`; `index.html` |
| Heavenly (`Heaven`): persona page for IGN LigmaFire; previously an extensionless file that Pages served as 404 | `README.md` |
| LegaGMe — The Legacy Board: achievement tracker, localStorage, JSON export/import, filters, seeded from the realm leaderboard; repository was empty until Nov 2026 | `README.md`; `index.html`; commit history (a zip was uploaded and deleted on 6 Apr 2026; nothing else until the 25 Nov rebuild) |

## Timeline

| Claim | Source |
|---|---|
| Account created 1 Mar 2026; `Heaven`, `Heavenly-site`, `Heavenly-` created 2 Mar; `maxxing` 6 Mar; `AiOutfit` 14 Mar; `LegaGMe` 6 Apr; `API` 6 Nov | GitHub API `created_at` |
| All six sites received their rebuild on 25 Nov 2026 ("100x rebuild" commits) | Commit history of each repository |
| 29 Nov 2026: PR #2 and #3 merged, PR #4 opened; 12 contributions that day | GraphQL contributions; PR data |

## Not verifiable — and therefore not shown

- Live HTTP status of the six `github.io` URLs (the build environment cannot reach `github.io`); the Pages API reports every site as `built`.
- The PR #4 statement that the nine test suites pass in the Luau VM — reported by the pull request, not re-run here.
- Location, e-mail, employment, education, certifications: none exist on the account, so none appear.
