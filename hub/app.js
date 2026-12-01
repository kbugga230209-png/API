import * as THREE from "three";

const REPOSITORIES = [
  {
    slug: "API",
    category: "game",
    type: "Roblox Luau 3D Co-op Game + Portfolio Hub",
    statusLabel: "Implemented & Verified in Workspace",
    statusKind: "live",
    desc: "DEADSHIFT (1–6 player co-op procedural highway horror extraction) + this 3D Portfolio Command Center.",
    upgrades: [
      "Added strict-typed PBR Future-is-Bright lighting, volumetric Atmosphere, Bloom, ColorCorrection & DepthOfField presets across all 5 weather types (src/shared/AtmospherePresets.luau).",
      "Built smooth client lighting/wind interpolation controller (src/client/Controllers/AtmosphereController.luau).",
      "Added GitHub Actions CI (.github/workflows/ci.yml) + automated Luau/portfolio security verifier."
    ],
    previewUrl: null,
    promptPath: "../modernization/packages/API/PROMPT.md",
    githubUrl: "https://github.com/kbugga230209-png/API"
  },
  {
    slug: "Heavenly-",
    category: "game",
    type: "Minecraft 3D Voxel Overworld & Shaders",
    statusLabel: "Modernization Package Built & Verified",
    statusKind: "pkg",
    desc: "THATMINECRAFT (Seed 9337) — upgraded from flat 2D isometric polygons to a true Three.js 3D voxel & shader engine.",
    upgrades: [
      "Procedural 16×16 nearest-neighbor pixel block textures (grass overhang, dirt, stone, oak/cherry trees, obsidian Nether portal, torches).",
      "Real-time directional sun/moon shadows, GLSL animated water wave & foam shader, flickering torch lights & Rain/Cherry/Clear biome weather.",
      "3D articulated Minecraft crew avatars (all 7 server legends) with raycast click/tap orbit fly-to & mobile bottom-sheet dossier."
    ],
    previewUrl: "../modernization/packages/Heavenly-/files/index.html",
    promptPath: "../modernization/packages/Heavenly-/PROMPT.md",
    githubUrl: "https://github.com/kbugga230209-png/Heavenly-"
  },
  {
    slug: "maxxing",
    category: "ai",
    type: "3D Biometric Vision & Harmony Web App",
    statusLabel: "Modernization Package Built & Verified",
    statusKind: "pkg",
    desc: "HEAVENLY AI Aesthetic Analyzer — 100% private on-device 468-landmark facial geometry & optimization protocols.",
    upgrades: [
      "Added interactive touch/mouse-rotatable 3D 468-Landmark Hologram Mesh Inspector alongside 2D Golden Calipers.",
      "Expanded from 4 to 7 deterministic proportion ratios + 7-axis Radar Polygon chart.",
      "Added WebRTC Live Camera mode with alignment oval, local progress log, and 1080×1350 PNG dossier export."
    ],
    previewUrl: "../modernization/packages/maxxing/files/index.html",
    promptPath: "../modernization/packages/maxxing/PROMPT.md",
    githubUrl: "https://github.com/kbugga230209-png/maxxing"
  },
  {
    slug: "AiOutfit",
    category: "ai",
    type: "3D Proportioned Stylist + FastAPI Backend",
    statusLabel: "Modernization Package Built & Verified",
    statusKind: "pkg",
    desc: "AI Outfit Finder — matches Height, Weight, Style, Indian ₹ Budget, Occasion & Season into a complete 3D look.",
    upgrades: [
      "Interactive 360° 3D Mannequin dynamically scaling torso/leg/shoulder proportions from Height (cm) & Weight (kg) with live colored 3D garment layers.",
      "Expanded to 8 archetypes (incl. Techwear & Indo-Western) with per-slot Lock/Unlock rerolling & persistent Capsule Lookbook.",
      "Completed the originally intended Python FastAPI backend (backend/server.py, outfit_ai.py, product_search.py) while keeping root 100% standalone."
    ],
    previewUrl: "../modernization/packages/AiOutfit/files/index.html",
    promptPath: "../modernization/packages/AiOutfit/PROMPT.md",
    githubUrl: "https://github.com/kbugga230209-png/AiOutfit"
  },
  {
    slug: "LegaGMe",
    category: "ai",
    type: "Voice/NLP Gym AI Logger + 3D Muscle Rig",
    statusLabel: "Modernization Package Built & Verified",
    statusKind: "pkg",
    desc: "Restores the original zipped Gym AI Notes app AND integrates the Heavenly Crew Legacy Board in one local-first suite.",
    upgrades: [
      "Restored natural-language & Web Speech API voice workout logger with multi-exercise parsing, kg/lb conversion, Epley 1RM & built-in Rest Timer.",
      "Added rotatable 3D Anatomical Muscle Activation Heatmap Rig illuminating Chest, Back, Shoulders, Arms, Legs & Core by set volume.",
      "Preserved the full Seed 9337 Crew Legacy Board tab + JSON backup export/import."
    ],
    previewUrl: "../modernization/packages/LegaGMe/files/index.html",
    promptPath: "../modernization/packages/LegaGMe/PROMPT.md",
    githubUrl: "https://github.com/kbugga230209-png/LegaGMe"
  },
  {
    slug: "Heaven",
    category: "editorial",
    type: "3D Celestial Persona Manifesto",
    statusLabel: "Modernization Package Built & Verified",
    statusKind: "pkg",
    desc: "HEAVENLY (IGN: LigmaFire / itz_crime_9) — atmospheric 5-act PvP persona manifesto.",
    upgrades: [
      "Real-time Three.js obsidian icosahedron monolith, golden orbital halo rings & 3D star-dust choreographed to scroll.",
      "Interactive Render-Distance Chunk Slider (2–16 chunks) modulating live 3D fog density.",
      "3D perspective-tilt Loadout cards, optional WebAudio A1 sub-bass drone & 1-tap IGN/Discord copy."
    ],
    previewUrl: "../modernization/packages/Heaven/files/index.html",
    promptPath: "../modernization/packages/Heaven/PROMPT.md",
    githubUrl: "https://github.com/kbugga230209-png/Heaven"
  },
  {
    slug: "Heavenly-site",
    category: "editorial",
    type: "3D Tactical Combat Dossier",
    statusLabel: "Modernization Package Built & Verified",
    statusKind: "pkg",
    desc: "Crimson-and-obsidian combat dossier (Pressure, Control, Fluid Adaptation, Identity — Kush Bugga).",
    upgrades: [
      "Real-time Three.js 3D crimson wireframe wave topology background.",
      "Interactive Tactical Entry & Spacing Sandbox demonstrating real-time off-axis counter-strafe angle dominance.",
      "Responsive 3-pillar glass dossier layout with direct portal transition into the 3D Realm."
    ],
    previewUrl: "../modernization/packages/Heavenly-site/files/index.html",
    promptPath: "../modernization/packages/Heavenly-site/PROMPT.md",
    githubUrl: "https://github.com/kbugga230209-png/Heavenly-site"
  }
];

/* ---------------- 3D Constellation Background ---------------- */
const canvas = document.getElementById("constellationCanvas");
let renderer = null;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
} catch (_) {
  renderer = null;
}

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 0, 16);

const group = new THREE.Group();
scene.add(group);

const nodeGeo = new THREE.OctahedronGeometry(0.28, 0);
const colors = [0x38bdf8, 0x34d399, 0xeab308, 0xfb7185, 0xa855f7, 0xf97316, 0x60a5fa];
const nodes = [];

for (let i = 0; i < 7; i++) {
  const ang = (i / 7) * Math.PI * 2;
  const m = new THREE.Mesh(
    nodeGeo,
    new THREE.MeshBasicMaterial({ color: colors[i], wireframe: true })
  );
  m.position.set(Math.cos(ang) * 6.5, Math.sin(ang) * 3.8, Math.sin(i * 1.7) * 2);
  group.add(m);
  nodes.push(m);
}

const linePts = [];
for (let i = 0; i < nodes.length; i++) {
  for (let j = i + 1; j < nodes.length; j++) {
    linePts.push(nodes[i].position.clone(), nodes[j].position.clone());
  }
}
const lineGeo = new THREE.BufferGeometry().setFromPoints(linePts);
group.add(
  new THREE.LineSegments(
    lineGeo,
    new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.11 })
  )
);

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  if (renderer) renderer.setSize(window.innerWidth, window.innerHeight);
});

function animate(now) {
  const t = now * 0.00035;
  group.rotation.y = Math.sin(t) * 0.32;
  group.rotation.x = Math.cos(t * 0.8) * 0.16;
  nodes.forEach((n, idx) => {
    n.rotation.y += 0.01 + idx * 0.002;
  });
  if (renderer) renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);

/* ---------------- Render Cards & Prompt Modal ---------------- */
const gridEl = document.getElementById("repoGrid");
const modalEl = document.getElementById("promptModal");
const modalTitle = document.getElementById("modalTitle");
const modalPre = document.getElementById("modalPre");

function renderCards(filter = "all") {
  gridEl.innerHTML = "";
  REPOSITORIES.filter((r) => filter === "all" || r.category === filter).forEach((repo) => {
    const card = document.createElement("article");
    card.className = "repo-card";
    card.innerHTML = `
      <div class="repo-top">
        <div>
          <div class="repo-type">${repo.type}</div>
          <h2 class="repo-name">${repo.slug}</h2>
        </div>
        <span class="status-pill ${repo.statusKind}">${repo.statusLabel}</span>
      </div>
      <p class="repo-desc">${repo.desc}</p>
      <ul class="upgrade-list">
        ${repo.upgrades.map((u) => `<li>${u}</li>`).join("")}
      </ul>
      <div class="card-actions">
        ${
          repo.previewUrl
            ? `<a class="btn-launch" href="${repo.previewUrl}" target="_blank" rel="noopener">Launch Upgraded 3D App ↗</a>`
            : `<a class="btn-launch" href="../modernization/PORTFOLIO_TRACKER.md" target="_blank" rel="noopener">View Master Tracker ↗</a>`
        }
        <button type="button" class="btn-prompt" data-prompt="${repo.promptPath}" data-slug="${repo.slug}">View / Copy Session Prompt</button>
        <a class="btn-prompt" style="text-decoration:none" href="${repo.githubUrl}" target="_blank" rel="noopener">GitHub Repo</a>
      </div>
    `;
    card.querySelector("[data-prompt]").addEventListener("click", async () => {
      modalTitle.textContent = `Implementation Prompt — kbugga230209-png/${repo.slug}`;
      modalPre.textContent = "Loading prompt…";
      modalEl.hidden = false;
      try {
        const res = await fetch(repo.promptPath);
        modalPre.textContent = await res.text();
      } catch (_) {
        modalPre.textContent = `See modernization/packages/${repo.slug}/PROMPT.md in workspace.`;
      }
    });
    gridEl.appendChild(card);
  });
}

document.querySelectorAll(".filter-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".filter-btn").forEach((b) => {
      b.setAttribute("aria-pressed", String(b === btn));
    });
    renderCards(btn.dataset.filter);
  });
});

document.getElementById("closeModalBtn").addEventListener("click", () => {
  modalEl.hidden = true;
});
document.getElementById("copyModalPromptBtn").addEventListener("click", (e) => {
  if (navigator.clipboard) {
    navigator.clipboard.writeText(modalPre.textContent);
    e.currentTarget.textContent = "Copied ✓";
    setTimeout(() => {
      e.currentTarget.textContent = "Copy Prompt";
    }, 1400);
  }
});

renderCards("all");
