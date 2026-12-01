# Fresh-Session Modernization Prompt — `kbugga230209-png/API` (*DEADSHIFT + 3D Highway Atmosphere Lab & Portfolio Hub*)

> **Package Verification:** Confirmed belonging to `kbugga230209-png/API`. Canonical source files inside `modernization/packages/API/files/` mirror the active modernized implementation deployed at the root of `kbugga230209-png/API` (`src/`, `hub/`, `.github/workflows/ci.yml`, `scripts/verify_portfolio.py`, `rokit.toml`, `index.html`, `README.md`).

If you open a future session in `kbugga230209-png/API` to deploy or extend this package, paste the prompt below:

---

```text
Deploy and verify the modernization package for `kbugga230209-png/API` (DEADSHIFT Roblox Co-op Survival Horror + 3D Highway Atmosphere Lab & Portfolio Command Center) from `modernization/packages/API/files/` on the active working branch without modifying `main` directly.

### Core Requirements & Guardrails
1. Confirm repository identity (`kbugga230209-png/API`) and preserve all original DEADSHIFT documentation (`docs/GDD.md`, `docs/TECH_SPEC.md`, `docs/WORLD_ASSET_CONTRACT.md`) and Milestone 1 strict Luau contracts (`Constants.luau`, `Types.luau`, `Protocol.luau`, `Schemas.luau`, `ServerTypes.luau`).
2. Maintain `--!strict` Luau typing across every file in `src/shared/`, `src/server/`, and `src/client/`, with zero server-private `SquadTelemetry` or `RunFlags` inside `ReplicatedStorage`.
3. Ensure `src/shared/AtmospherePresets.luau` and `src/client/Controllers/AtmosphereController.luau` cover all 7 `RunPhase`s (`Lobby`, `Briefing`, `Day`, `Dusk`, `Night`, `Extraction`, `Ended`) and all 5 `WeatherId`s (`Clear`, `HeavyFog`, `RedSandstorm`, `ElectricalStorm`, `AcidRain`).
4. Ensure `hub/` (`index.html`, `styles.css`, `app.js`, `og.jpg`) renders both the interactive 3D DEADSHIFT Highway Atmosphere Lab and the 7-repository launcher cleanly across desktop (1440×900) and mobile (390×844) viewports.
5. Run `stylua --check src`, `selene src`, `rojo sourcemap`, `luau-lsp analyze`, `rojo build`, ESLint on `hub/app.js`, and `python3 scripts/verify_portfolio.py`, then commit and open a Pull Request against `main`.
```
