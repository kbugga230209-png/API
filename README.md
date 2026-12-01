# DEADSHIFT & GitHub Portfolio Modernization Hub (`kbugga230209-png/API`)

This repository serves two roles:
1. **DEADSHIFT** — 1–6 player cooperative procedural survival horror extraction game for Roblox (`Luau` / `Rojo`), upgraded with PBR Future-is-Bright lighting, volumetric atmosphere, weather post-processing (`src/shared/AtmospherePresets.luau`, `src/client/Controllers/AtmosphereController.luau`), and automated GitHub Actions CI (`.github/workflows/ci.yml`).
2. **2026 GitHub Portfolio Modernization Command Center** — Complete audit, live-testable 3D modernized builds, and fresh-session implementation prompts for every repository in `kbugga230209-png`.

---

## Portfolio Modernization Index

- **Master Portfolio Tracker:** [`modernization/PORTFOLIO_TRACKER.md`](modernization/PORTFOLIO_TRACKER.md)
- **Interactive 3D Portfolio Hub:** [`hub/index.html`](hub/index.html) (`python3 -m http.server 8080`)
- **Ready-to-Execute Modernization Packages & Session Prompts:**
  - **`API`** *(DEADSHIFT + Hub)* — [`modernization/packages/API/PROMPT.md`](modernization/packages/API/PROMPT.md)
  - **`Heavenly-`** (*ThatMinecraft 3D Voxel & Shader Engine*) — [`modernization/packages/Heavenly-/PROMPT.md`](modernization/packages/Heavenly-/PROMPT.md) · [`files/`](modernization/packages/Heavenly-/files/)
  - **`maxxing`** (*HEAVENLY 3D 468-Landmark Aesthetic Analyzer*) — [`modernization/packages/maxxing/PROMPT.md`](modernization/packages/maxxing/PROMPT.md) · [`files/`](modernization/packages/maxxing/files/)
  - **`AiOutfit`** (*3D Proportioned Mannequin Stylist + FastAPI Backend*) — [`modernization/packages/AiOutfit/PROMPT.md`](modernization/packages/AiOutfit/PROMPT.md) · [`files/`](modernization/packages/AiOutfit/files/)
  - **`LegaGMe`** (*Voice/NLP Gym AI Notes + 3D Muscle Heatmap Rig + Crew Legacy Board*) — [`modernization/packages/LegaGMe/PROMPT.md`](modernization/packages/LegaGMe/PROMPT.md) · [`files/`](modernization/packages/LegaGMe/files/)
  - **`Heaven`** (*HEAVENLY 3D Celestial Persona — IGN: LigmaFire*) — [`modernization/packages/Heaven/PROMPT.md`](modernization/packages/Heaven/PROMPT.md) · [`files/`](modernization/packages/Heaven/files/)
  - **`Heavenly-site`** (*HEAVENLY 3D Tactical Combat Dossier*) — [`modernization/packages/Heavenly-site/PROMPT.md`](modernization/packages/Heavenly-site/PROMPT.md) · [`files/`](modernization/packages/Heavenly-site/files/)

---

## DEADSHIFT Documentation & Toolchain
- **Game Design Baseline:** [`docs/GDD.md`](docs/GDD.md)
- **Technical Architecture Baseline:** [`docs/TECH_SPEC.md`](docs/TECH_SPEC.md)
- **World Asset Contract v1.0:** [`docs/WORLD_ASSET_CONTRACT.md`](docs/WORLD_ASSET_CONTRACT.md)

```bash
# Install pinned Roblox toolchain (rojo 7.7.1, selene 0.27.1, stylua 2.0.2, luau-lsp 1.36.0)
rokit install

# Verify Luau strictness, shared-boundary security & all 7 portfolio modernization packages
python3 scripts/verify_portfolio.py
```
