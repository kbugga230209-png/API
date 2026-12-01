import * as THREE from "three";

/* ---------------- Exact Luau Preset Data (mirrors AtmospherePresets.luau) ---------------- */
const PHASE_PROFILES = {
  Lobby: { clockTime: 16.2, brightness: 2.4, ambient: 0x302c2a, outdoor: 0x5c564e },
  Briefing: { clockTime: 7.4, brightness: 2.1, ambient: 0x2a2c34, outdoor: 0x585c68 },
  Day: { clockTime: 13.5, brightness: 3.0, ambient: 0x3a3630, outdoor: 0x766e62 },
  Dusk: { clockTime: 18.15, brightness: 1.65, ambient: 0x2c1c1a, outdoor: 0x56342a },
  Night: { clockTime: 1.2, brightness: 0.35, ambient: 0x0c0e16, outdoor: 0x141824 },
  Extraction: { clockTime: 5.6, brightness: 1.4, ambient: 0x242a32, outdoor: 0x465260 },
  Ended: { clockTime: 6.2, brightness: 1.8, ambient: 0x26262a, outdoor: 0x4c4c54 }
};

const WEATHER_PROFILES = {
  Clear: { density: 0.28, color: 0xd6c6b0, decay: 0x84705e, wind: [8, 0, 3], particle: 0xfef3c7 },
  HeavyFog: { density: 0.64, color: 0xa2aab2, decay: 0x58606a, wind: [4, 0, 2], particle: 0xcbd5e1 },
  RedSandstorm: { density: 0.58, color: 0xc4623a, decay: 0x702a18, wind: [38, 2, 14], particle: 0xf97316 },
  ElectricalStorm: { density: 0.46, color: 0x6c7c9e, decay: 0x303a56, wind: [26, 0, -18], particle: 0x93c5fd },
  AcidRain: { density: 0.52, color: 0x88a876, decay: 0x405836, wind: [18, -4, 9], particle: 0x86efac }
};

const REPOSITORIES = [
  {
    slug: "API",
    category: "game",
    type: "Roblox Luau 3D Co-op Game + Portfolio Hub",
    statusLabel: "Deployed & CI-Verified in Repository",
    statusKind: "live",
    desc: "DEADSHIFT (1–6 player co-op procedural highway horror extraction) + this interactive 3D Highway Atmosphere Lab & Portfolio Command Center.",
    upgrades: [
      "Strict-typed PBR Future-is-Bright lighting, volumetric Atmosphere, Bloom, ColorCorrection & DepthOfField presets across 7 RunPhases × 5 WeatherIds (src/shared/AtmospherePresets.luau).",
      "Smooth client lighting/wind interpolation controller (src/client/Controllers/AtmosphereController.luau) + Interactive 3D Highway Lab above.",
      "GitHub Actions CI (.github/workflows/ci.yml: Rokit + StyLua + Selene + Luau-LSP + Rojo build) + automated security verifier."
    ],
    previewUrl: "#deadshiftHeading",
    previewLabel: "Focus 3D Highway Lab ↑",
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
    previewLabel: "Launch Upgraded 3D App ↗",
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
    previewLabel: "Launch Upgraded 3D App ↗",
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
    previewLabel: "Launch Upgraded 3D App ↗",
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
    previewLabel: "Launch Upgraded 3D App ↗",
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
    previewLabel: "Launch Upgraded 3D App ↗",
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
    previewLabel: "Launch Upgraded 3D App ↗",
    promptPath: "../modernization/packages/Heavenly-site/PROMPT.md",
    githubUrl: "https://github.com/kbugga230209-png/Heavenly-site"
  }
];

/* ---------------- 1. Background 3D Constellation ---------------- */
const bgCanvas = document.getElementById("constellationCanvas");
let bgRenderer = null;
try {
  bgRenderer = new THREE.WebGLRenderer({ canvas: bgCanvas, antialias: true, alpha: true });
  bgRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  bgRenderer.setSize(window.innerWidth, window.innerHeight);
} catch {
  bgRenderer = null;
}

const bgScene = new THREE.Scene();
const bgCamera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 100);
bgCamera.position.set(0, 0, 16);

const constellationGroup = new THREE.Group();
bgScene.add(constellationGroup);

const nodeGeo = new THREE.OctahedronGeometry(0.28, 0);
const nodeColors = [0x38bdf8, 0x34d399, 0xeab308, 0xfb7185, 0xa855f7, 0xf97316, 0x60a5fa];
const nodes = [];

for (let i = 0; i < 7; i++) {
  const ang = (i / 7) * Math.PI * 2;
  const m = new THREE.Mesh(
    nodeGeo,
    new THREE.MeshBasicMaterial({ color: nodeColors[i], wireframe: true })
  );
  m.position.set(Math.cos(ang) * 6.5, Math.sin(ang) * 3.8, Math.sin(i * 1.7) * 2);
  constellationGroup.add(m);
  nodes.push(m);
}

const linePts = [];
for (let i = 0; i < nodes.length; i++) {
  for (let j = i + 1; j < nodes.length; j++) {
    linePts.push(nodes[i].position.clone(), nodes[j].position.clone());
  }
}
constellationGroup.add(
  new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(linePts),
    new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.1 })
  )
);

/* ---------------- 2. Interactive DEADSHIFT 3D Highway Atmosphere Lab ---------------- */
const dsCanvas = document.getElementById("deadshiftCanvas");
let dsRenderer = null;
try {
  dsRenderer = new THREE.WebGLRenderer({ canvas: dsCanvas, antialias: true });
  dsRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
} catch {
  dsRenderer = null;
}

const dsScene = new THREE.Scene();
dsScene.background = new THREE.Color(0x0c0e16);
dsScene.fog = new THREE.FogExp2(0x141824, 0.045);

const dsCamera = new THREE.PerspectiveCamera(52, 16 / 10, 0.1, 140);
let camYaw = 0.42;
let camPitch = 0.28;
let camDist = 14.5;

const hemiLight = new THREE.HemisphereLight(0x585c68, 0x0c0e16, 0.65);
dsScene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xffeedd, 0.55);
dirLight.position.set(12, 18, 10);
dsScene.add(dirLight);

// Procedural Endless Highway Strip + Center Dashes + Guardrails + Mileposts
const highwayGroup = new THREE.Group();
dsScene.add(highwayGroup);

const desertFloor = new THREE.Mesh(
  new THREE.PlaneGeometry(140, 140),
  new THREE.MeshStandardMaterial({ color: 0x26211d, roughness: 0.96 })
);
desertFloor.rotation.x = -Math.PI / 2;
desertFloor.position.y = -0.04;
highwayGroup.add(desertFloor);

const asphalt = new THREE.Mesh(
  new THREE.PlaneGeometry(7.6, 140),
  new THREE.MeshStandardMaterial({ color: 0x161920, roughness: 0.82, metalness: 0.08 })
);
asphalt.rotation.x = -Math.PI / 2;
highwayGroup.add(asphalt);

const dashMat = new THREE.MeshStandardMaterial({
  color: 0xeab308,
  emissive: 0x422006,
  roughness: 0.5
});
const dashGeo = new THREE.BoxGeometry(0.18, 0.02, 2.4);
const roadDashes = [];
for (let i = 0; i < 18; i++) {
  const dash = new THREE.Mesh(dashGeo, dashMat);
  dash.position.set(0, 0.015, -54 + i * 6.5);
  highwayGroup.add(dash);
  roadDashes.push(dash);
}

const postGeo = new THREE.CylinderGeometry(0.08, 0.1, 1.4, 6);
const postMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.5, roughness: 0.5 });
const reflectorMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
const reflectorGeo = new THREE.BoxGeometry(0.12, 0.18, 0.06);
const roadsidePosts = [];
for (let i = 0; i < 14; i++) {
  for (const side of [-1, 1]) {
    const holder = new THREE.Group();
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.y = 0.7;
    holder.add(post);
    const refl = new THREE.Mesh(reflectorGeo, reflectorMat);
    refl.position.set(0, 1.15, 0);
    holder.add(refl);
    holder.position.set(side * 4.2, 0, -52 + i * 8);
    highwayGroup.add(holder);
    roadsidePosts.push(holder);
  }
}

// Armored Extraction Rig (ScrapRV / ArmoredBus silhouette)
const rigGroup = new THREE.Group();
dsScene.add(rigGroup);

const chassisMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.45, roughness: 0.55 });
const armorMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.4 });
const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.55, 5.4), chassisMat);
chassis.position.y = 1.15;
rigGroup.add(chassis);

const cab = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.05, 2.1), armorMat);
cab.position.set(0, 1.95, -0.6);
rigGroup.add(cab);

const plow = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.65, 0.45), armorMat);
plow.position.set(0, 0.65, -2.85);
rigGroup.add(plow);

const wheelGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.36, 14);
wheelGeo.rotateZ(Math.PI / 2);
const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 });
const wheels = [];
for (const [wx, wz] of [
  [-1.3, -1.75],
  [1.3, -1.75],
  [-1.3, 1.65],
  [1.3, 1.65]
]) {
  const w = new THREE.Mesh(wheelGeo, wheelMat);
  w.position.set(wx, 0.48, wz);
  rigGroup.add(w);
  wheels.push(w);
}

// Headlights & Taillights
const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
for (const lx of [-0.85, 0.85]) {
  const frontBulb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.08), bulbMat);
  frontBulb.position.set(lx, 1.05, -2.72);
  rigGroup.add(frontBulb);
  const rearBulb = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.18, 0.08), tailMat);
  rearBulb.position.set(lx, 1.05, 2.72);
  rigGroup.add(rearBulb);
}

const leftSpot = new THREE.SpotLight(0xfffbeb, 6.5, 42, Math.PI / 5.5, 0.45, 1.2);
leftSpot.position.set(-0.85, 1.1, -2.7);
leftSpot.target.position.set(-0.85, 0.1, -22);
rigGroup.add(leftSpot, leftSpot.target);

const rightSpot = new THREE.SpotLight(0xfffbeb, 6.5, 42, Math.PI / 5.5, 0.45, 1.2);
rightSpot.position.set(0.85, 1.1, -2.7);
rightSpot.target.position.set(0.85, 0.1, -22);
rigGroup.add(rightSpot, rightSpot.target);

// Weather Particle Field (Sand / Fog Motes / Acid Rain / Storm Sparks)
const PARTICLE_COUNT = 260;
const pPositions = new Float32Array(PARTICLE_COUNT * 3);
for (let i = 0; i < PARTICLE_COUNT; i++) {
  pPositions[i * 3] = (Math.random() - 0.5) * 32;
  pPositions[i * 3 + 1] = Math.random() * 11 + 0.2;
  pPositions[i * 3 + 2] = (Math.random() - 0.5) * 44;
}
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute("position", new THREE.BufferAttribute(pPositions, 3));
const pMat = new THREE.PointsMaterial({
  color: 0xfef3c7,
  size: 0.14,
  transparent: true,
  opacity: 0.55
});
const weatherPoints = new THREE.Points(pGeo, pMat);
dsScene.add(weatherPoints);

// State & Controls matching AtmosphereController.luau
let activePhase = "Night";
let activeWeather = "Clear";
let activeIntensity = 1.0;
let headlightsOn = true;
let simulatedMile = 42.8;

function resizeDeadshift() {
  if (!dsCanvas) return;
  const rect = dsCanvas.parentElement.getBoundingClientRect();
  const w = Math.max(280, Math.floor(rect.width));
  const h = Math.max(280, Math.floor(rect.height));
  dsCamera.aspect = w / h;
  dsCamera.updateProjectionMatrix();
  if (dsRenderer) dsRenderer.setSize(w, h, false);
}

function formatClock(hoursFloat) {
  const hrs = Math.floor(hoursFloat) % 24;
  const mins = Math.floor((hoursFloat - Math.floor(hoursFloat)) * 60);
  return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

function applyDeadshiftPreset() {
  const phase = PHASE_PROFILES[activePhase] || PHASE_PROFILES.Night;
  const weather = WEATHER_PROFILES[activeWeather] || WEATHER_PROFILES.Clear;
  const nightBonus = activePhase === "Night" ? 0.08 : 0;
  const targetDensity = Math.min(
    0.88,
    Math.max(0, 0.22 + (weather.density - 0.22) * activeIntensity + nightBonus)
  );

  const skyColor = new THREE.Color(phase.outdoor).lerp(
    new THREE.Color(weather.color),
    0.45 * activeIntensity
  );
  dsScene.background.copy(skyColor);
  dsScene.fog.color.copy(skyColor);
  dsScene.fog.density = 0.018 + targetDensity * 0.075;

  hemiLight.color.setHex(phase.outdoor);
  hemiLight.groundColor.setHex(phase.ambient);
  hemiLight.intensity = 0.35 + phase.brightness * 0.32;

  dirLight.intensity = phase.brightness * 0.55;
  const sunAngle = ((phase.clockTime - 6) / 24) * Math.PI * 2;
  dirLight.position.set(Math.cos(sunAngle) * 18, Math.max(3, Math.sin(sunAngle) * 22), 10);

  pMat.color.setHex(weather.particle);
  pMat.opacity = 0.18 + activeIntensity * 0.62;
  pMat.size = activeWeather === "AcidRain" ? 0.18 : 0.14;

  leftSpot.visible = headlightsOn;
  rightSpot.visible = headlightsOn;
  bulbMat.color.setHex(headlightsOn ? 0xfef9c3 : 0x475569);

  const wx = Math.round(weather.wind[0] * activeIntensity);
  const wy = Math.round(weather.wind[1] * activeIntensity);
  const wz = Math.round(weather.wind[2] * activeIntensity);

  document.getElementById("dsTelemetryChip").textContent =
    `PHASE: ${activePhase.toUpperCase()} · WEATHER: ${activeWeather.toUpperCase()} · MILE ${simulatedMile.toFixed(1)}`;
  document.getElementById("dsClockChip").textContent =
    `CLOCK ${formatClock(phase.clockTime)} · DENSITY ${targetDensity.toFixed(2)}`;
  document.getElementById("roClock").textContent = `${phase.clockTime.toFixed(2)} h`;
  document.getElementById("roBright").textContent = phase.brightness.toFixed(2);
  document.getElementById("roDensity").textContent = targetDensity.toFixed(2);
  document.getElementById("roWind").textContent = `(${wx}, ${wy}, ${wz})`;
}

// Orbit / Drag & Zoom interaction on DEADSHIFT canvas
let dragging = false;
let lastX = 0;
let lastY = 0;
dsCanvas.addEventListener("pointerdown", (e) => {
  dragging = true;
  lastX = e.clientX;
  lastY = e.clientY;
});
window.addEventListener("pointermove", (e) => {
  if (!dragging) return;
  camYaw -= (e.clientX - lastX) * 0.007;
  camPitch = Math.max(0.08, Math.min(1.05, camPitch + (e.clientY - lastY) * 0.006));
  lastX = e.clientX;
  lastY = e.clientY;
});
window.addEventListener("pointerup", () => {
  dragging = false;
});
dsCanvas.addEventListener(
  "wheel",
  (e) => {
    e.preventDefault();
    camDist = Math.max(7.5, Math.min(26, camDist + e.deltaY * 0.012));
  },
  { passive: false }
);

document.querySelectorAll("[data-phase]").forEach((btn) => {
  btn.addEventListener("click", () => {
    activePhase = btn.dataset.phase;
    document.querySelectorAll("[data-phase]").forEach((b) => {
      b.setAttribute("aria-pressed", String(b === btn));
    });
    applyDeadshiftPreset();
  });
});

document.querySelectorAll("[data-weather]").forEach((btn) => {
  btn.addEventListener("click", () => {
    activeWeather = btn.dataset.weather;
    document.querySelectorAll("[data-weather]").forEach((b) => {
      b.setAttribute("aria-pressed", String(b === btn));
    });
    applyDeadshiftPreset();
  });
});

const intensitySlider = document.getElementById("intensitySlider");
intensitySlider.addEventListener("input", () => {
  activeIntensity = Number(intensitySlider.value) / 100;
  document.getElementById("intensityVal").textContent = `${intensitySlider.value}%`;
  applyDeadshiftPreset();
});

const headlightsBtn = document.getElementById("toggleHeadlightsBtn");
headlightsBtn.addEventListener("click", () => {
  headlightsOn = !headlightsOn;
  headlightsBtn.setAttribute("aria-pressed", String(headlightsOn));
  headlightsBtn.textContent = `Rig Headlights: ${headlightsOn ? "ON" : "OFF"}`;
  applyDeadshiftPreset();
});

window.addEventListener("resize", () => {
  bgCamera.aspect = window.innerWidth / window.innerHeight;
  bgCamera.updateProjectionMatrix();
  if (bgRenderer) bgRenderer.setSize(window.innerWidth, window.innerHeight);
  resizeDeadshift();
});

let prevTime = performance.now();
function animate(now) {
  const dt = Math.min(0.05, (now - prevTime) / 1000);
  prevTime = now;
  const t = now * 0.00035;

  // Constellation update
  constellationGroup.rotation.y = Math.sin(t) * 0.32;
  constellationGroup.rotation.x = Math.cos(t * 0.8) * 0.16;
  nodes.forEach((n, idx) => {
    n.rotation.y += 0.01 + idx * 0.002;
  });
  if (bgRenderer) bgRenderer.render(bgScene, bgCamera);

  // DEADSHIFT Highway forward motion & weather drift
  const speed = 14.0;
  simulatedMile = (simulatedMile + dt * 0.02) % 100;
  roadDashes.forEach((d) => {
    d.position.z += speed * dt;
    if (d.position.z > 56) d.position.z -= 117;
  });
  roadsidePosts.forEach((p) => {
    p.position.z += speed * dt;
    if (p.position.z > 56) p.position.z -= 112;
  });
  wheels.forEach((w) => {
    w.rotation.x -= speed * dt * 1.4;
  });
  rigGroup.position.y = Math.sin(now * 0.012) * 0.025;

  const weather = WEATHER_PROFILES[activeWeather] || WEATHER_PROFILES.Clear;
  const posAttr = pGeo.getAttribute("position");
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    let px = posAttr.getX(i) + weather.wind[0] * 0.12 * activeIntensity * dt;
    let py = posAttr.getY(i) + (weather.wind[1] - 2.2) * dt;
    let pz = posAttr.getZ(i) + (speed * 0.75 + weather.wind[2] * 0.1) * dt;
    if (px > 16) px = -16;
    if (px < -16) px = 16;
    if (py < 0.1) py = 11;
    if (pz > 22) pz = -22;
    posAttr.setXYZ(i, px, py, pz);
  }
  posAttr.needsUpdate = true;

  // ElectricalStorm subtle lightning flash
  if (activeWeather === "ElectricalStorm" && Math.sin(now * 0.037) > 0.985) {
    dirLight.intensity = 3.6;
  }

  dsCamera.position.set(
    Math.sin(camYaw) * Math.cos(camPitch) * camDist,
    Math.sin(camPitch) * camDist + 1.2,
    Math.cos(camYaw) * Math.cos(camPitch) * camDist
  );
  dsCamera.lookAt(0, 1.15, -2.0);
  if (dsRenderer) dsRenderer.render(dsScene, dsCamera);

  requestAnimationFrame(animate);
}

resizeDeadshift();
applyDeadshiftPreset();
requestAnimationFrame(animate);

/* ---------------- 3. Render Portfolio Cards & Prompt Modal ---------------- */
const gridEl = document.getElementById("repoGrid");
const modalEl = document.getElementById("promptModal");
const modalTitle = document.getElementById("modalTitle");
const modalPre = document.getElementById("modalPre");

function renderCards(filter = "all") {
  gridEl.innerHTML = "";
  REPOSITORIES.filter((r) => filter === "all" || r.category === filter).forEach((repo) => {
    const card = document.createElement("article");
    card.className = "repo-card";
    const isAnchor = repo.previewUrl.startsWith("#");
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
        <a class="btn-launch" href="${repo.previewUrl}" ${isAnchor ? "" : 'target="_blank" rel="noopener"'}>${repo.previewLabel}</a>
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
      } catch {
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
  const targetBtn = e.currentTarget;
  if (navigator.clipboard) {
    navigator.clipboard.writeText(modalPre.textContent);
    targetBtn.textContent = "Copied ✓";
    setTimeout(() => {
      targetBtn.textContent = "Copy Prompt";
    }, 1400);
  }
});

renderCards("all");
