# AI Outfit Finder — 3D Proportioned Stylist & Full-Stack Engine

Find your complete look — calibrated to your **Height (cm)**, **Weight (kg)**, **Style Archetype**, **Indian-market ₹ Budget Tier**, **Occasion**, and **Season**.

**Live:** `https://kbugga230209-png.github.io/AiOutfit/`

## 2026 Modernization Highlights

- **Interactive 3D Body-Proportioned Stylist Mannequin:** WebGL Three.js mannequin scales shoulder/torso/leg proportions dynamically from your height & weight, rendering 3D layered garments (base top, seasonal outerwear shell, trousers, footwear, accessories) tinted to your active color palette with 360° orbit controls and skin-undertone matching.
- **8 Archetypes × 3 ₹ Tiers × Per-Slot Locking:** `Streetwear`, `Minimal`, `Formal`, `Gym`, `Old Money`, `Party`, `Techwear`, and `Festive Indo-Western`. Lock individual slots (`🔒 Lock`) so you can keep shoes you love while rerolling the jacket or shirt.
- **Persistent Capsule Lookbook (`localStorage`):** Save favorite combinations locally and copy formatted look lists in one click.
- **Completed Optional Python FastAPI Backend (`backend/`):** Fulfills the original `backend/server.py`, `outfit_ai.py`, `product_search.py`, and `database/cache.json` architecture with Pydantic v2 validation and Indian e-commerce search link generation — while keeping root `index.html` 100% standalone for GitHub Pages.

## Run Locally

**Frontend (Standalone 3D Web App):**
```bash
python3 -m http.server 8000
```

**Optional FastAPI Backend:**
```bash
pip install -r backend/requirements.txt
uvicorn backend.server:app --host 0.0.0.0 --port 8001
```
