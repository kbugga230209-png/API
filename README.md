# DEADSHIFT & GitHub Portfolio Modernization Hub (`kbugga230209-png/API`)

Cooperative procedural survival horror extraction game for Roblox (`Luau` / `Rojo`) + Interactive 3D Highway Atmosphere Lab & 2026 GitHub Portfolio Modernization Command Center.

---

## 1. DEADSHIFT (`src/` · Roblox `--!strict` Luau + Rojo)

**DEADSHIFT** is a 1–6 player cooperative procedural highway horror extraction game built with strict-typed Luau contracts, server-authoritative slice ownership, and Future-is-Bright atmospheric rendering.

### Documentation
- **Game Design Baseline:** [`docs/GDD.md`](docs/GDD.md)
- **Technical Architecture Baseline:** [`docs/TECH_SPEC.md`](docs/TECH_SPEC.md)
- **World Asset Contract v1.0:** [`docs/WORLD_ASSET_CONTRACT.md`](docs/WORLD_ASSET_CONTRACT.md)

### Project Layout
- `src/shared/` — Replicated shared types (`Types.luau`), constants (`Constants.luau`), PBR lighting/weather profiles (`AtmospherePresets.luau`), network protocol (`Net/Protocol.luau`), and runtime payload validators (`Net/Schemas.luau`). Strictly zero server-private telemetry or secrets.
- `src/server/` — Server-authoritative `AuthoritativeRunContext`, `SquadTelemetry` (`Core/ServerTypes.luau`), and server bootstrap (`Bootstrap.server.luau`).
- `src/client/` — Client bootstrap (`ClientBootstrap.client.luau`) and smooth `TweenService` lighting/atmosphere/wind controller (`Controllers/AtmosphereController.luau`).

### Toolchain Setup & Commands
 Toolchain versions are pinned in `rokit.toml`:
- `rojo`: `7.7.1` (`rojo-rbx/rojo@7.7.1`)
- `selene`: `0.33.0` (`Kampfkarren/selene@0.33.0`)
- `stylua`: `2.6.0` (`JohnnyMorganz/StyLua@2.6.0`)
- `luau-lsp`: `1.70.1` (`JohnnyMorganz/luau-lsp@1.70.1`)

```bash
# Provision pinned Roblox developer tools
rokit install

# Check Luau formatting
stylua --check src

# Lint Luau sources
selene src

# Generate Rojo sourcemap and run Luau strict type analysis
curl -sSfL "https://raw.githubusercontent.com/JohnnyMorganz/luau-lsp/main/scripts/globalTypes.d.luau" -o globalTypes.d.luau
rojo sourcemap default.project.json -o sourcemap.json
luau-lsp analyze --definitions=globalTypes.d.luau --sourcemap=sourcemap.json src

# Build Roblox place artifact
rojo build default.project.json -o DEADSHIFT.rbxl

# Verify Luau contracts, shared-boundary security & all 7 portfolio modernization packages
python3 scripts/verify_portfolio.py
```

---

## 2. Interactive 3D Highway Lab & Portfolio Modernization Index (`hub/` & `modernization/`)

- **Master Portfolio Tracker:** [`modernization/PORTFOLIO_TRACKER.md`](modernization/PORTFOLIO_TRACKER.md)
- **Interactive 3D Highway Lab & Hub:** [`hub/index.html`](hub/index.html) (`python3 -m http.server 8080`)
- **Verified Modernization Packages & Session Prompts:**
  - **`API`** *(DEADSHIFT + 3D Highway Lab & Hub)* — [`modernization/packages/API/PROMPT.md`](modernization/packages/API/PROMPT.md) · [`files/`](modernization/packages/API/files/)
  - **`Heavenly-`** (*ThatMinecraft 3D Voxel & Shader Engine*) — [`modernization/packages/Heavenly-/PROMPT.md`](modernization/packages/Heavenly-/PROMPT.md) · [`files/`](modernization/packages/Heavenly-/files/)
  - **`maxxing`** (*HEAVENLY 3D 468-Landmark Aesthetic Analyzer*) — [`modernization/packages/maxxing/PROMPT.md`](modernization/packages/maxxing/PROMPT.md) · [`files/`](modernization/packages/maxxing/files/)
  - **`AiOutfit`** (*3D Proportioned Mannequin Stylist + FastAPI Backend*) — [`modernization/packages/AiOutfit/PROMPT.md`](modernization/packages/AiOutfit/PROMPT.md) · [`files/`](modernization/packages/AiOutfit/files/)
  - **`LegaGMe`** (*Voice/NLP Gym AI Notes + 3D Muscle Heatmap Rig + Crew Legacy Board*) — [`modernization/packages/LegaGMe/PROMPT.md`](modernization/packages/LegaGMe/PROMPT.md) · [`files/`](modernization/packages/LegaGMe/files/)
  - **`Heaven`** (*HEAVENLY 3D Celestial Persona — IGN: LigmaFire*) — [`modernization/packages/Heaven/PROMPT.md`](modernization/packages/Heaven/PROMPT.md) · [`files/`](modernization/packages/Heaven/files/)
  - **`Heavenly-site`** (*HEAVENLY 3D Tactical Combat Dossier*) — [`modernization/packages/Heavenly-site/PROMPT.md`](modernization/packages/Heavenly-site/PROMPT.md) · [`files/`](modernization/packages/Heavenly-site/files/)
