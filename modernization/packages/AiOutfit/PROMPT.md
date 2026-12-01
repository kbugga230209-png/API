# Fresh-Session Modernization Prompt — `kbugga230209-png/AiOutfit` (*AI Outfit Finder*)

Paste everything inside the block below into a new Arena session opened in **`kbugga230209-png/AiOutfit`**:

---

```text
Upgrade and modernize this repository (`kbugga230209-png/AiOutfit` — AI Outfit Finder: "Find your outfit") on the current working branch and open a Pull Request when verified.

### 1. Pre-Built Verified Package Available
A complete, tested 2026 modernization package (both the 3D WebGL client stylist AND the completed FastAPI Python backend originally envisioned in early commits) is ready in `kbugga230209-png/API` (branch `arena/cf7be8e3-api` under `modernization/packages/AiOutfit/files/`).

First, clone that branch to `/tmp/api_pkg` to inspect and adopt the prepared files:
  git clone --depth 1 --branch arena/cf7be8e3-api https://github.com/kbugga230209-png/API.git /tmp/api_pkg

### 2. Core Identity & Modernization Requirements
- **GitHub Pages Standalone Root + Optional FastAPI Backend:** Keep `index.html`, `styles.css`, `app.js`, `og.jpg`, and `README.md` at the repository root so GitHub Pages works immediately with zero server required, AND restore a real, clean, working `backend/` (`server.py`, `outfit_ai.py`, `product_search.py`, `requirements.txt`, `database/cache.json`) with Pydantic v2 schemas and CORS hardening.
- **Interactive 3D Body-Proportioned Mannequin:** Render a 360°-rotatable Three.js 3D mannequin that dynamically adjusts frame proportions to `Height (cm)` and `Weight (kg)`, supports undertone selection, and previews layered garments (top, seasonal jacket shell, bottoms, shoes, chain/accessory) in the active style's color palette.
- **8 Archetypes & Per-Slot Locking:** Support `Streetwear`, `Minimal`, `Formal`, `Gym`, `Old Money`, `Party`, `Techwear`, and `Indo-Western` across 3 Indian-market ₹ budget tiers (`budget`, `midrange`, `premium`), smart occasion overrides, auto-detected Indian seasons, per-slot `Lock / Unlock` rerolling, and a persistent `localStorage` Saved Lookbook.

### 3. Verification & Delivery
1. Copy the root frontend files and `backend/` + `database/` into the repository.
2. Verify Python syntax & unit behavior of `backend/outfit_ai.py` and `backend/product_search.py`, and verify the web app over a local HTTP server across mobile, tablet, and desktop viewports with zero console errors.
3. Commit cleanly to your active working branch, push to `origin`, and open a Pull Request.
```
