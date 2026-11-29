# DEADSHIFT

Cooperative procedural survival horror extraction game for Roblox (Luau / Rojo).

## Documentation
- **Game Design Baseline:** [`docs/GDD.md`](docs/GDD.md)
- **Technical Architecture Baseline:** [`docs/TECH_SPEC.md`](docs/TECH_SPEC.md)

## Toolchain Setup
Toolchain versions are pinned in `rokit.toml`:
- `rojo`: `7.7.1` (`rojo-rbx/rojo@7.7.1`)
- `selene`: `0.27.1` (`Kampfkarren/selene@0.27.1`)
- `stylua`: `2.0.2` (`JohnnyMorganz/StyLua@2.0.2`)
- `luau-lsp`: `1.36.0` (`JohnnyMorganz/luau-lsp@1.36.0`)

```bash
rokit install
```

## Common Commands
```bash
# Build Roblox place file
rojo build -o DEADSHIFT.rbxl

# Lint Luau sources
selene src

# Check Luau formatting
stylua --check src

# Generate Rojo sourcemap and run Luau strict type analysis
rojo sourcemap default.project.json -o sourcemap.json
luau-lsp analyze --sourcemap=sourcemap.json src
```

## Project Layout
- `src/shared/` — Replicated shared types, constants, network protocol, and payload schemas (strictly no secrets or server-authoritative state).
- `src/server/` — Server-authoritative core types, bootstrap, and services (`ServerScriptService`).
- `src/client/` — Client bootstrap and controllers (`StarterPlayerScripts`).
