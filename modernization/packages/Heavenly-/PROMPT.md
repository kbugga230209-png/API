# Fresh-Session Modernization Prompt — `kbugga230209-png/Heavenly-` (*ThatMinecraft*)

Paste everything inside the block below into a new Arena session opened in **`kbugga230209-png/Heavenly-`**:

---

```text
Upgrade and modernize this repository (`kbugga230209-png/Heavenly-` — THATMINECRAFT Realm Lobby) on the current working branch and open a Pull Request when verified.

### 1. Pre-Built Verified Package Available
A complete, tested 2026 3D WebGL Voxel & Shader modernization package has already been prepared for this exact repository in `kbugga230209-png/API` (branch `arena/cf7be8e3-api` under `modernization/packages/Heavenly-/files/`).

First, fetch the prepared files via `gh` / `git` from `kbugga230209-png/API` (`arena/cf7be8e3-api`) into `/tmp/pkg` so you can inspect, adopt, and further polish them:
  git clone --depth 1 --branch arena/cf7be8e3-api https://github.com/kbugga230209-png/API.git /tmp/api_pkg

### 2. Core Identity & Data You MUST Preserve
- Preserve the exact world identity: **THATMINECRAFT**, deterministic world **Seed `9337`**, all **7 crew members** (`KushXWhore`, `Pearl fr`, `Gigafire22`, `NotySmasui`, `LifeIsALie_48`, `.NotDarkSpirit`, `NOTXKUSHAL`) with their real names, server roles, favorite weapons, biomes, descriptions, and spawn coordinates.
- Preserve all **6 inventory hotbar modules** (`PvP Stronghold`, `Exploration Atlas`, `Builder Workshop`, `Chaos Syndicate`, `Player Profiles`, `Server Map / Leaderboard`) and the exact **Spruce Leaderboard** records (`412 Wins`, `187 Blueprints`, `512 TNT`, `64 Biomes`, `87 Splats`).
- Maintain GitHub Pages root compatibility (`index.html`, `styles.css`, `app.js`, `og.jpg`, `README.md` at repo root).

### 3. Required Modernization Standards
- **3D Voxel Graphics, Textures & Shaders:** True Three.js WebGL 3D voxel overworld (`InstancedMesh` with interior-face/buried-block culling), crisp nearest-neighbor 16x16 pixel-art textures (grass, dirt, stone, sand, snow, oak/cherry trees, obsidian Nether portal, torches), ACES Filmic tone mapping, real-time directional sun/moon shadows, flickering torch point lights, custom GLSL animated water wave/foam shader, and interactive Time (`Cycle`, `Noon`, `Sunset`, `Night`) + Biome Weather (`Clear`, `Rain`, `Cherry`) controls.
- **3D Crew Avatars & Smooth Camera:** Articulated 3D Minecraft avatars standing on the terrain with idle breathing/head-turn animation, raycast click/tap selection, projected floating nametags, and smooth `OrbitControls` fly-to camera focus.
- **Responsive UX & Accessibility:** Mobile collapsible HUD dock, mobile bottom-sheet player dossier, keyboard hotbar shortcuts (`1–6` + `Escape`), `aria-pressed` / `role="dialog"` semantics, and `prefers-reduced-motion` compliance.

### 4. Verification & Delivery
1. Copy/integrate `index.html`, `styles.css`, `app.js`, `og.jpg`, and `README.md` into the repository root (removing any obsolete inline-only single-file remnants if superseded, while keeping `og.jpg`).
2. Start a local static server and verify zero console/JS errors, responsive layout across mobile (390x844), tablet (820x1180), and desktop (1440x900), hotbar switching, crew profile fly-to, and shader presets.
3. Commit cleanly to your session's working branch, push to `origin`, and open a Pull Request summarizing the upgrade.
```
