# Fresh-Session Modernization Prompt — `kbugga230209-png/API` (*DEADSHIFT + Portfolio Command Center*)

> **Note:** Because `API` is the authorized repository of the current session, its modernization (`AtmospherePresets.luau`, `AtmosphereController.luau`, `.github/workflows/ci.yml`, `scripts/verify_portfolio.py`, and the 3D Portfolio Command Center in `hub/`) has **already been implemented and verified** on branch `arena/cf7be8e3-api`.

If you ever open a future session in `API` to continue expanding **DEADSHIFT**'s 3D world, gameplay, and shaders, paste this prompt:

---

```text
Continue modernizing and expanding `kbugga230209-png/API` (DEADSHIFT Roblox Co-op Survival Horror + 3D Portfolio Hub) on the active working branch.

### Core Guardrails
1. Maintain `--!strict` Luau typing across every file in `src/shared/`, `src/server/`, and `src/client/`.
2. Respect the World Asset Contract (`docs/WORLD_ASSET_CONTRACT.md`) and `TECH_SPEC.md` security boundaries: zero server-private `SquadTelemetry` or `RunFlags` inside `ReplicatedStorage`.
3. Leverage `src/shared/AtmospherePresets.luau` and `src/client/Controllers/AtmosphereController.luau` for all Day/Dusk/Night and dynamic weather transitions (`Clear`, `HeavyFog`, `RedSandstorm`, `ElectricalStorm`, `AcidRain`).
4. Run `python3 scripts/verify_portfolio.py` plus `stylua --check src`, `selene src`, and `luau-lsp analyze` before opening a Pull Request.
```
