# THATMINECRAFT — 3D Voxel Overworld & Shader Realm Lobby

The interactive 3D Minecraft server hub for the Heavenly crew (**Seed `9337`**).

**Live:** `https://kbugga230209-png.github.io/Heavenly-/`

## 2026 Modernization Highlights

- **True WebGL 3D Voxel Engine (`InstancedMesh`):** Replaces the flat 2D isometric canvas with an interactive 3D voxel overworld (`OrbitControls` mouse + touch orbit, pan, pinch-zoom, and smooth fly-to camera transitions) with buried-block occlusion culling.
- **Procedural 16×16 Pixel-Art Block Textures:** Nearest-neighbor crisp pixel textures generated in-browser for grass top/overhang, coarse dirt, cracked stone, sand, snow caps, oak bark/rings, oak & cherry foliage, obsidian, and torches.
- **Custom Shaders, Dynamic Lighting & Biome Weather:**
  - Real-time directional sun/moon shadow mapping (`PCFSoftShadowMap`), ACES Filmic tone mapping, atmospheric fog, twinkling night starfield, and flickering warm point-lit torches + glowing Nether portal.
  - Custom GLSL animated water wave & foam shader.
  - Live **Time** (`Cycle`, `Noon`, `Sunset`, `Night`) and **Biome Weather** (`Clear Fireflies`, `Overworld Rain`, `Cherry Blossom Drift`) toggles.
- **3D Articulated Crew Avatars:** All 7 server legends (`KushXWhore`, `Pearl fr`, `Gigafire22`, `NotySmasui`, `LifeIsALie_48`, `.NotDarkSpirit`, `NOTXKUSHAL`) stand at their exact spawn coordinates in 3D with idle limb/head motion, weapons, raycast click/tap selection, and projected nametags.
- **Responsive Across Mobile, Tablet & Desktop:** Collapsible HUD dock, bottom-sheet player dossier on mobile, hotbar keyboard shortcuts (`1–6`), full ARIA accessibility, and `prefers-reduced-motion` support.

## Run Locally

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000` in any modern browser. Zero build step required for GitHub Pages.
