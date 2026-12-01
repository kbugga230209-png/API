# Fresh-Session Modernization Prompt — `kbugga230209-png/LegaGMe` (*Gym AI Notes + Legacy Suite*)

Paste everything inside the block below into a new Arena session opened in **`kbugga230209-png/LegaGMe`**:

---

```text
Upgrade and modernize this repository (`kbugga230209-png/LegaGMe`) on the current working branch and open a Pull Request when verified.

### 1. Forensic Context & Pre-Built Package
In commit `aefd275`, this repository originally contained `build-gym-ai-notes-app.zip` (**Gym AI Notes** — a voice + AI natural-language workout logger with date-based history and muscle-group categorization), which was later replaced by a standalone *Legacy Board* because the zip wasn't unpacked for GitHub Pages.

A complete, tested 2026 modernization package that **restores and upgrades the original Gym AI Notes vision AND preserves the Heavenly Crew Legacy Board** has already been built in `kbugga230209-png/API` (branch `arena/cf7be8e3-api` under `modernization/packages/LegaGMe/files/`).

First, clone that branch to `/tmp/api_pkg` to inspect and adopt the prepared files:
  git clone --depth 1 --branch arena/cf7be8e3-api https://github.com/kbugga230209-png/API.git /tmp/api_pkg

### 2. Core Requirements
- **GitHub Pages Ready Root (`index.html`, `styles.css`, `app.js`, `og.jpg`, `README.md`):** Zero-build ES module architecture so GitHub Pages serves the live app immediately without a broken zip file.
- **Gym AI Notes (Primary Tab + History Tab):**
  - Multi-exercise natural-language text & Web Speech API voice input (`sets × reps`, `kg`/`lb` conversion, muscle-group inference, Epley 1RM calculation, total tonnage KPIs, built-in Rest Timer, and optional local-storage OpenRouter key support).
  - **Interactive 3D Muscle Activation Heatmap Rig:** 360°-rotatable Three.js anterior/posterior muscle model (`Chest`, `Back`, `Shoulders`, `Arms`, `Legs`, `Core`) whose emissive glow scales with logged set volume.
- **Crew Legacy Board (Dedicated Tab):** Preserve all Seed `9337` crew feats (`KushXWhore` 412 wins, `LifeIsALie_48` 187 blueprints, `NOTXKUSHAL` 512 TNT, `NotySmasui` 64 biomes, `Pearl fr` 87 yoinks, `Gigafire22` 40 waystones), `+1/+10/-1` controls, custom milestones, and unified JSON Export/Import backup.

### 3. Verification & Delivery
1. Copy `index.html`, `styles.css`, `app.js`, `og.jpg`, and `README.md` into the repository root.
2. Serve locally and verify multi-exercise parsing, 3D muscle heatmap updates, tab switching (`Gym AI Logger` / `Workout History` / `Crew Legacy Board`), JSON export, and responsive mobile/tablet/desktop layout with zero console errors.
3. Commit cleanly to your active working branch, push to `origin`, and open a Pull Request.
```
