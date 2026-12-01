/**
 * THATMINECRAFT — 3D WebGL Voxel Overworld & Shader Engine
 * Preserves canonical Seed 9337, all 7 crew members, roles, weapons, biomes,
 * hotbar navigation, and leaderboard stats while upgrading to true 3D voxel
 * instancing, procedural 16x16 pixel-art PBR textures, dynamic lighting/shadows,
 * animated water shader, biome weather particles, and articulated 3D avatars.
 */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

/* ---------------- Canonical Crew & Server Data (Preserved) ---------------- */
const CREW_DATA = [
  {
    username: "KushXWhore",
    displayName: "Kush",
    role: "PvP Specialist",
    weapon: "Diamond Sword",
    biome: "Basalt Deltas",
    description: "Lightning-fast arena sentinel chaining crits & pearl traps.",
    colors: { head: "#d8b48b", torso: "#2d7de0", arm: "#1f4b8f", leg: "#101e45", accent: "#38bdf8" },
    spawn: { x: 6, z: 9 }
  },
  {
    username: "Pearl fr",
    displayName: "Parv",
    role: "Troll",
    weapon: "Fishing Rod",
    biome: "Mushroom Fields",
    description: "Chaos fisher who yanks everyone off platforms for laughs.",
    colors: { head: "#e0b68f", torso: "#c72f2f", arm: "#8c1b1b", leg: "#1f0505", accent: "#f87171" },
    spawn: { x: 11, z: 12 }
  },
  {
    username: "Gigafire22",
    displayName: "Rishabh",
    role: "Peaceful",
    weapon: "Totem Shield",
    biome: "Flower Forest",
    description: "Keeps the paths lit and the bees calm with gentle builds.",
    colors: { head: "#e8c09b", torso: "#3d9257", arm: "#307042", leg: "#1d4028", accent: "#4ade80" },
    spawn: { x: 14, z: 6 }
  },
  {
    username: "NotySmasui",
    displayName: "Samarth",
    role: "Explorer",
    weapon: "Compass",
    biome: "Jagged Peaks",
    description: "Cartographer of every chunk, marking secrets on maps.",
    colors: { head: "#dab38d", torso: "#b88b3c", arm: "#8d6924", leg: "#2e2414", accent: "#fbbf24" },
    spawn: { x: 17, z: 10 }
  },
  {
    username: "LifeIsALie_48",
    displayName: "Het",
    role: "Builder",
    weapon: "Netherite Pickaxe",
    biome: "Cherry Grove",
    description: "Architect stacking copper + cherry palettes for mansions.",
    colors: { head: "#e3c2a0", torso: "#7a53b1", arm: "#59357f", leg: "#1b0f26", accent: "#c084fc" },
    spawn: { x: 8, z: 4 }
  },
  {
    username: ".NotDarkSpirit",
    displayName: "Shade",
    role: "Troll",
    weapon: "Potion Of Invisibility",
    biome: "Deep Dark",
    description: "Ghostly prankster leaving redstone whispers everywhere.",
    colors: { head: "#c8b196", torso: "#242237", arm: "#1a1828", leg: "#0c0b13", accent: "#818cf8" },
    spawn: { x: 12, z: 15 }
  },
  {
    username: "NOTXKUSHAL",
    displayName: "Kushal",
    role: "Chaos",
    weapon: "Minecart TNT",
    biome: "Crimson Forest",
    description: "Detonates rails, laughs, repeats. The chaos quota keeper.",
    colors: { head: "#d4aa81", torso: "#ff5b2e", arm: "#b43a1a", leg: "#27110b", accent: "#fb923c" },
    spawn: { x: 4, z: 13 }
  }
];

const SCOREBOARD_DATA = [
  { category: "Best PvP", player: "KushXWhore", stat: "412 Wins" },
  { category: "Best Builder", player: "LifeIsALie_48", stat: "187 Blueprints" },
  { category: "Most Chaos", player: "NOTXKUSHAL", stat: "512 TNT" },
  { category: "Best Explorer", player: "NotySmasui", stat: "64 Biomes" },
  { category: "Most Deaths", player: "Pearl fr", stat: "87 Splats" }
];

const SECTIONS = {
  pvp: {
    title: "PvP Stronghold",
    text: "Diamond Sword warps you into the obsidian arena queue. Armor stands rattle whenever a duel begins.",
    list: [
      "KushXWhore holds the server crit streak at 412 confirmed wins.",
      "Pearl fr yoinks duelists off elevated bridges with fishing rods."
    ],
    match: (p) => p.role.includes("PvP") || p.username === "Pearl fr"
  },
  exploration: {
    title: "Exploration Atlas",
    text: "Compass slot pings the cartography wing. Orbit across the valleys while explorers chart distant chunks.",
    list: [
      "NotySmasui mapped 64 unique biomes from Basalt Deltas to Jagged Peaks.",
      "Gigafire22 maintains lantern-lit safe waystones across spawn."
    ],
    match: (p) => ["Explorer", "Peaceful"].includes(p.role)
  },
  builders: {
    title: "Builder Workshop",
    text: "Crafting Table opens the build bench. Oxidized copper, cherry logs, and prismarine pallets line the hills.",
    list: [
      "LifeIsALie_48 leads server megabase & Cherry Grove mansion builds.",
      "Gigafire22 weaves flower-lined oak pathways and bee sanctuaries."
    ],
    match: (p) => p.role.includes("Builder") || p.username === "Gigafire22"
  },
  chaos: {
    title: "Chaos Syndicate",
    text: "TNT slot arms the prank log. Expect trapped chests, rail-minecart detonations, and Deep Dark shrieker traps.",
    list: [
      "NOTXKUSHAL oversees TNT rail logistics (512 blocks detonated).",
      "Pearl fr + .NotDarkSpirit wire invisible redstone mischief."
    ],
    match: (p) => ["Chaos", "Troll"].some((t) => p.role.includes(t))
  },
  profiles: {
    title: "Player Profiles",
    text: "Click any 3D avatar standing in the voxel overworld or pick a crew tag below to fly the camera in and inspect their loadout.",
    list: [
      "3D articulated avatars with idle breathing, head look, and gear.",
      "Press keys 1–6 to switch hotbar modules at any time."
    ],
    match: () => true
  },
  leaderboard: {
    title: "Server Map & Planks",
    text: "Cartography map syncs the carved spruce scoreboard. Click any leaderboard row to fly directly to that record-holder.",
    list: [
      "PvP Crown → KushXWhore (412 Wins)",
      "Builder Crown → LifeIsALie_48 (187 Blueprints)",
      "Chaos Crown → NOTXKUSHAL (512 TNT)"
    ],
    match: (p) => ["KushXWhore", "LifeIsALie_48", "NOTXKUSHAL"].includes(p.username)
  }
};

/* ---------------- Deterministic PRNG & Seed 9337 World ---------------- */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generateWorldData(size = 24) {
  const heights = [];
  const treeMap = new Map();
  const flowerSet = new Set();
  const rand = mulberry32(9337);

  for (let x = 0; x < size; x++) {
    heights[x] = [];
    for (let z = 0; z < size; z++) {
      const dist1 = Math.hypot(x - size * 0.4, z - size * 0.35);
      const dist2 = Math.hypot(x - size * 0.75, z - size * 0.2);
      let base =
        4 +
        Math.sin((x + 2) * 0.45) * 1.6 +
        Math.cos((z + 5) * 0.35) * 1.4 +
        Math.sin((x + z) * 0.2) * 1.8;
      base += Math.max(0, (size * 0.35 - dist1) * 0.12);
      base += Math.max(0, (size * 0.22 - dist2) * 0.25);
      if (x < 3 || z < 3 || x > size - 4 || z > size - 4) base = Math.min(base, 3.2);
      base = Math.max(2, Math.min(13, Math.round(base)));
      heights[x][z] = base;

      // Avoid placing trees directly on player spawns
      const onPlayer = CREW_DATA.some(
        (p) => Math.abs(p.spawn.x - x) <= 1 && Math.abs(p.spawn.z - z) <= 1
      );
      if (!onPlayer && base > 5 && base <= 9 && rand() > 0.8) {
        treeMap.set(`${x},${z}`, rand() > 0.72 ? "cherry" : "oak");
      } else if (!onPlayer && base >= 5 && base <= 8 && rand() > 0.86) {
        flowerSet.add(`${x},${z}`);
      }
    }
  }
  return { size, heights, waterLevel: 4, treeMap, flowerSet };
}

/* ---------------- Procedural 16x16 Pixel-Art Block Textures ---------------- */
function makePixelTexture(seed, painter) {
  const c = document.createElement("canvas");
  c.width = 16;
  c.height = 16;
  const g = c.getContext("2d");
  const rng = mulberry32(seed);
  painter(g, rng);
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  return tex;
}

function fillNoise(g, rng, palette, w = 16, h = 16) {
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      g.fillStyle = palette[Math.floor(rng() * palette.length)];
      g.fillRect(x, y, 1, 1);
    }
  }
}

function createTextures() {
  const grassTop = makePixelTexture(101, (g, rng) => {
    fillNoise(g, rng, ["#4ca62b", "#57b832", "#439625", "#62c43a", "#3d8b21"]);
  });

  const dirt = makePixelTexture(102, (g, rng) => {
    fillNoise(g, rng, ["#6b4423", "#5c3a1e", "#784d2a", "#4f3118", "#825530"]);
  });

  const grassSide = makePixelTexture(103, (g, rng) => {
    fillNoise(g, rng, ["#6b4423", "#5c3a1e", "#784d2a", "#4f3118"]);
    for (let x = 0; x < 16; x++) {
      const overhang = 2 + Math.floor(rng() * 3);
      for (let y = 0; y < overhang; y++) {
        g.fillStyle = rng() > 0.4 ? "#54b431" : "#439625";
        g.fillRect(x, y, 1, 1);
      }
    }
  });

  const stone = makePixelTexture(104, (g, rng) => {
    fillNoise(g, rng, ["#7a7d80", "#6e7073", "#86898c", "#616366", "#8f9296"]);
    for (let y = 2; y < 15; y += 4) {
      g.fillStyle = "rgba(35,37,40,0.35)";
      g.fillRect(Math.floor(rng() * 6), y, 6 + Math.floor(rng() * 5), 1);
    }
  });

  const sand = makePixelTexture(105, (g, rng) => {
    fillNoise(g, rng, ["#dcd1a0", "#e6dbb0", "#cfc391", "#d6ca98"]);
  });

  const snow = makePixelTexture(106, (g, rng) => {
    fillNoise(g, rng, ["#f1f7ff", "#e4eefb", "#ffffff", "#d9e7f7"]);
  });

  const logSide = makePixelTexture(107, (g, rng) => {
    for (let x = 0; x < 16; x++) {
      const col = x % 4 === 0 ? "#472d14" : x % 2 === 0 ? "#5e3d1e" : "#6d4825";
      for (let y = 0; y < 16; y++) {
        g.fillStyle = rng() > 0.8 ? "#422912" : col;
        g.fillRect(x, y, 1, 1);
      }
    }
  });

  const logTop = makePixelTexture(108, (g) => {
    g.fillStyle = "#523418";
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = "#b58b52";
    g.fillRect(2, 2, 12, 12);
    g.fillStyle = "#8f6938";
    g.fillRect(4, 4, 8, 8);
    g.fillStyle = "#bda36b";
    g.fillRect(6, 6, 4, 4);
  });

  const oakLeaves = makePixelTexture(109, (g, rng) => {
    fillNoise(g, rng, ["#2d6e1e", "#398527", "#235917", "#469c31", "#1d4712"]);
  });

  const cherryLeaves = makePixelTexture(110, (g, rng) => {
    fillNoise(g, rng, ["#f472b6", "#f9a8d4", "#ec4899", "#fbcfe8", "#db2777"]);
  });

  const obsidian = makePixelTexture(111, (g, rng) => {
    fillNoise(g, rng, ["#140f24", "#1d1536", "#0d0918", "#2b1d4f", "#3b1d6e"]);
  });

  const torchSide = makePixelTexture(112, (g) => {
    g.clearRect(0, 0, 16, 16);
    g.fillStyle = "#6e4720";
    g.fillRect(6, 5, 4, 11);
    g.fillStyle = "#fde047";
    g.fillRect(6, 2, 4, 3);
    g.fillStyle = "#fb923c";
    g.fillRect(7, 1, 2, 2);
  });

  return {
    grassMat: [
      new THREE.MeshStandardMaterial({ map: grassSide, roughness: 0.88 }),
      new THREE.MeshStandardMaterial({ map: grassSide, roughness: 0.88 }),
      new THREE.MeshStandardMaterial({ map: grassTop, roughness: 0.85 }),
      new THREE.MeshStandardMaterial({ map: dirt, roughness: 0.95 }),
      new THREE.MeshStandardMaterial({ map: grassSide, roughness: 0.88 }),
      new THREE.MeshStandardMaterial({ map: grassSide, roughness: 0.88 })
    ],
    dirtMat: new THREE.MeshStandardMaterial({ map: dirt, roughness: 0.95 }),
    stoneMat: new THREE.MeshStandardMaterial({ map: stone, roughness: 0.9, metalness: 0.05 }),
    sandMat: new THREE.MeshStandardMaterial({ map: sand, roughness: 0.9 }),
    snowMat: new THREE.MeshStandardMaterial({ map: snow, roughness: 0.65 }),
    logMat: [
      new THREE.MeshStandardMaterial({ map: logSide, roughness: 0.9 }),
      new THREE.MeshStandardMaterial({ map: logSide, roughness: 0.9 }),
      new THREE.MeshStandardMaterial({ map: logTop, roughness: 0.85 }),
      new THREE.MeshStandardMaterial({ map: logTop, roughness: 0.85 }),
      new THREE.MeshStandardMaterial({ map: logSide, roughness: 0.9 }),
      new THREE.MeshStandardMaterial({ map: logSide, roughness: 0.9 })
    ],
    oakLeavesMat: new THREE.MeshStandardMaterial({ map: oakLeaves, roughness: 0.82 }),
    cherryLeavesMat: new THREE.MeshStandardMaterial({ map: cherryLeaves, roughness: 0.75 }),
    obsidianMat: new THREE.MeshStandardMaterial({ map: obsidian, roughness: 0.4, metalness: 0.35 }),
    portalMat: new THREE.MeshBasicMaterial({
      color: 0xa855f7,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide
    }),
    torchWoodMat: new THREE.MeshStandardMaterial({ map: torchSide, roughness: 0.85 }),
    flameMat: new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
  };
}

/* ---------------- Scene Setup & Fallback Guard ---------------- */
const canvas = document.getElementById("realmCanvas");
const labelLayer = document.getElementById("labelLayer");
const reduceMotion =
  window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const world = generateWorldData(24);
const HALF = world.size / 2;

let renderer = null;
try {
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance"
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
} catch (err) {
  console.warn("WebGL unavailable; running HUD in safe headless mode:", err);
}

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x6ec4ff);
scene.fog = new THREE.FogExp2(0x8ecae6, 0.018);

const camera = new THREE.PerspectiveCamera(
  46,
  window.innerWidth / window.innerHeight,
  0.1,
  180
);
const DEFAULT_CAM_POS = new THREE.Vector3(21, 19, 23);
const DEFAULT_TARGET = new THREE.Vector3(0, 4.5, 0);
camera.position.copy(DEFAULT_CAM_POS);

const controls = new OrbitControls(camera, canvas);
controls.target.copy(DEFAULT_TARGET);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.minDistance = 7;
controls.maxDistance = 46;
controls.maxPolarAngle = Math.PI * 0.47;
controls.update();

/* ---------------- Lighting & Celestial Bodies ---------------- */
const hemiLight = new THREE.HemisphereLight(0xbfe8ff, 0x2d3a24, 0.72);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff4d6, 1.55);
sunLight.position.set(18, 28, 14);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(1024, 1024);
sunLight.shadow.camera.near = 2;
sunLight.shadow.camera.far = 75;
const d = 18;
sunLight.shadow.camera.left = -d;
sunLight.shadow.camera.right = d;
sunLight.shadow.camera.top = d;
sunLight.shadow.camera.bottom = -d;
sunLight.shadow.bias = -0.0008;
scene.add(sunLight);

const skyOrbGroup = new THREE.Group();
scene.add(skyOrbGroup);

const sunMesh = new THREE.Mesh(
  new THREE.BoxGeometry(3.2, 3.2, 3.2),
  new THREE.MeshBasicMaterial({ color: 0xfff08a })
);
const moonMesh = new THREE.Mesh(
  new THREE.BoxGeometry(2.6, 2.6, 2.6),
  new THREE.MeshBasicMaterial({ color: 0xcbd5ff })
);
skyOrbGroup.add(sunMesh, moonMesh);

// Pixel Starfield for Night Sky
const starGeo = new THREE.BufferGeometry();
const starPositions = new Float32Array(240 * 3);
const starRng = mulberry32(777);
for (let i = 0; i < 240; i++) {
  const theta = starRng() * Math.PI * 2;
  const phi = starRng() * Math.PI * 0.44;
  const r = 68;
  starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
  starPositions[i * 3 + 1] = r * Math.cos(phi) + 8;
  starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
}
starGeo.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
const starMat = new THREE.PointsMaterial({
  color: 0xe2e8f0,
  size: 0.55,
  transparent: true,
  opacity: 0
});
const starField = new THREE.Points(starGeo, starMat);
scene.add(starField);

/* ---------------- Build Instanced Voxel Terrain + Landmarks ---------------- */
const mats = createTextures();
const blockBuckets = {
  grass: [],
  dirt: [],
  stone: [],
  sand: [],
  snow: [],
  log: [],
  oakLeaves: [],
  cherryLeaves: [],
  obsidian: []
};

function toWorldCoord(gx, gy, gz) {
  return new THREE.Vector3(gx - HALF + 0.5, gy + 0.5, gz - HALF + 0.5);
}

for (let x = 0; x < world.size; x++) {
  for (let z = 0; z < world.size; z++) {
    const colH = world.heights[x][z];
    for (let y = 0; y < colH; y++) {
      // Occlusion cull completely hidden interior blocks
      const buried =
        y + 1 < colH &&
        x > 0 &&
        z > 0 &&
        x < world.size - 1 &&
        z < world.size - 1 &&
        world.heights[x - 1][z] > y &&
        world.heights[x + 1][z] > y &&
        world.heights[x][z - 1] > y &&
        world.heights[x][z + 1] > y;
      if (buried) continue;

      let kind = "stone";
      if (y === colH - 1) {
        if (colH <= world.waterLevel) kind = "sand";
        else if (colH >= 10) kind = "snow";
        else kind = "grass";
      } else if (colH - y <= 2) {
        kind = "dirt";
      }
      blockBuckets[kind].push(toWorldCoord(x, y, z));
    }

    const treeType = world.treeMap.get(`${x},${z}`);
    if (treeType) {
      const leafKey = treeType === "cherry" ? "cherryLeaves" : "oakLeaves";
      const trunkH = treeType === "cherry" ? 4 : 3;
      for (let ty = 0; ty < trunkH; ty++) {
        blockBuckets.log.push(toWorldCoord(x, colH + ty, z));
      }
      for (let lx = -2; lx <= 2; lx++) {
        for (let lz = -2; lz <= 2; lz++) {
          for (let ly = trunkH - 1; ly <= trunkH + 1; ly++) {
            const dist = Math.abs(lx) + Math.abs(lz) + (ly === trunkH + 1 ? 1 : 0);
            if (dist <= 3 && !(lx === 0 && lz === 0 && ly < trunkH)) {
              blockBuckets[leafKey].push(toWorldCoord(x + lx, colH + ly, z + lz));
            }
          }
        }
      }
    }
  }
}

// Add a signature Nether Portal landmark near the high ridge (x=3, z=4)
const portalBaseY = world.heights[3][4];
for (let py = 0; py < 5; py++) {
  blockBuckets.obsidian.push(toWorldCoord(2, portalBaseY + py, 4));
  blockBuckets.obsidian.push(toWorldCoord(5, portalBaseY + py, 4));
}
blockBuckets.obsidian.push(toWorldCoord(3, portalBaseY, 4));
blockBuckets.obsidian.push(toWorldCoord(4, portalBaseY, 4));
blockBuckets.obsidian.push(toWorldCoord(3, portalBaseY + 4, 4));
blockBuckets.obsidian.push(toWorldCoord(4, portalBaseY + 4, 4));

const portalGlow = new THREE.Mesh(new THREE.PlaneGeometry(2, 3), mats.portalMat);
portalGlow.position.copy(toWorldCoord(3.5, portalBaseY + 2, 4));
scene.add(portalGlow);

const portalLight = new THREE.PointLight(0xc084fc, 1.8, 10);
portalLight.position.copy(portalGlow.position);
scene.add(portalLight);

const unitBox = new THREE.BoxGeometry(1, 1, 1);
const matLookup = {
  grass: mats.grassMat,
  dirt: mats.dirtMat,
  stone: mats.stoneMat,
  sand: mats.sandMat,
  snow: mats.snowMat,
  log: mats.logMat,
  oakLeaves: mats.oakLeavesMat,
  cherryLeaves: mats.cherryLeavesMat,
  obsidian: mats.obsidianMat
};

const dummy = new THREE.Object3D();
Object.entries(blockBuckets).forEach(([key, positions]) => {
  if (!positions.length) return;
  const inst = new THREE.InstancedMesh(unitBox, matLookup[key], positions.length);
  inst.castShadow = key !== "sand";
  inst.receiveShadow = true;
  positions.forEach((pos, idx) => {
    dummy.position.copy(pos);
    dummy.scale.set(1, 1, 1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    inst.setMatrixAt(idx, dummy.matrix);
  });
  inst.instanceMatrix.needsUpdate = true;
  scene.add(inst);
});

/* ---------------- Custom GLSL Animated Water Shader ---------------- */
const waterUniforms = {
  uTime: { value: 0 },
  uDaylight: { value: 0.85 },
  uDeepColor: { value: new THREE.Color(0x1d4ed8) },
  uShallowColor: { value: new THREE.Color(0x38bdf8) }
};

const waterGeo = new THREE.PlaneGeometry(world.size, world.size, 36, 36);
waterGeo.rotateX(-Math.PI / 2);

const waterMat = new THREE.ShaderMaterial({
  uniforms: waterUniforms,
  transparent: true,
  vertexShader: `
    uniform float uTime;
    varying vec2 vUv;
    varying float vWave;
    void main() {
      vUv = uv;
      vec3 pos = position;
      float w = sin(pos.x * 1.4 + uTime * 2.1) * 0.06 + cos(pos.z * 1.7 + uTime * 1.7) * 0.05;
      pos.y += w;
      vWave = w;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    }
  `,
  fragmentShader: `
    uniform float uDaylight;
    uniform vec3 uDeepColor;
    uniform vec3 uShallowColor;
    varying vec2 vUv;
    varying float vWave;
    void main() {
      vec2 grid = floor(vUv * 48.0);
      float checker = mod(grid.x + grid.y, 2.0) * 0.06;
      float foam = smoothstep(0.055, 0.095, vWave) * 0.28;
      vec3 base = mix(uDeepColor, uShallowColor, 0.45 + vWave * 3.2 + checker);
      vec3 lit = base * (0.32 + 0.78 * uDaylight) + vec3(foam * uDaylight);
      gl_FragColor = vec4(lit, 0.82);
    }
  `
});

const waterMesh = new THREE.Mesh(waterGeo, waterMat);
waterMesh.position.set(0, world.waterLevel - 0.14, 0);
scene.add(waterMesh);

/* ---------------- Glowing Overworld Torches & Clouds ---------------- */
const torchCoords = [
  [7, 10],
  [13, 7],
  [10, 13],
  [16, 11],
  [5, 12]
];
const torchLights = [];
const torchFlames = [];

torchCoords.forEach(([tx, tz]) => {
  const ty = world.heights[tx][tz];
  const pos = toWorldCoord(tx, ty, tz);
  const stick = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.62, 0.16), mats.torchWoodMat);
  stick.position.set(pos.x, ty + 0.31, pos.z);
  scene.add(stick);

  const flame = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), mats.flameMat);
  flame.position.set(pos.x, ty + 0.68, pos.z);
  scene.add(flame);
  torchFlames.push(flame);

  const pt = new THREE.PointLight(0xffa94d, 0.9, 7.5, 1.8);
  pt.position.set(pos.x, ty + 0.9, pos.z);
  scene.add(pt);
  torchLights.push(pt);
});

// Voxel Clouds
const cloudGroup = new THREE.Group();
const cloudMat = new THREE.MeshStandardMaterial({
  color: 0xf8fafc,
  roughness: 1,
  transparent: true,
  opacity: 0.86
});
[
  [-8, 17, -6, 5, 0.8, 3],
  [5, 18.5, -9, 6, 0.8, 2.5],
  [9, 16.8, 6, 4.5, 0.8, 3],
  [-10, 18, 8, 5.5, 0.8, 2.5]
].forEach(([cx, cy, cz, sx, sy, sz]) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), cloudMat);
  m.position.set(cx, cy, cz);
  cloudGroup.add(m);
});
scene.add(cloudGroup);

/* ---------------- Biome Weather Particle System ---------------- */
const PARTICLE_COUNT = 220;
const weatherGeo = new THREE.BufferGeometry();
const weatherPos = new Float32Array(PARTICLE_COUNT * 3);
const pRng = mulberry32(404);
for (let i = 0; i < PARTICLE_COUNT; i++) {
  weatherPos[i * 3] = (pRng() - 0.5) * 28;
  weatherPos[i * 3 + 1] = 2 + pRng() * 18;
  weatherPos[i * 3 + 2] = (pRng() - 0.5) * 28;
}
weatherGeo.setAttribute("position", new THREE.BufferAttribute(weatherPos, 3));
const weatherMat = new THREE.PointsMaterial({
  color: 0xfef08a,
  size: 0.22,
  transparent: true,
  opacity: 0.75
});
const weatherPoints = new THREE.Points(weatherGeo, weatherMat);
scene.add(weatherPoints);

/* ---------------- 3D Articulated Crew Avatars + Floating Labels ---------------- */
const crewEntries = [];
const pickTargets = [];

function createCrewAvatar(member, index) {
  const root = new THREE.Group();
  const gx = member.spawn.x;
  const gz = member.spawn.z;
  const groundY = world.heights[gx][gz];
  const worldPos = toWorldCoord(gx, groundY, gz);
  root.position.set(worldPos.x, groundY, worldPos.z);

  const headMat = new THREE.MeshStandardMaterial({ color: member.colors.head, roughness: 0.8 });
  const torsoMat = new THREE.MeshStandardMaterial({ color: member.colors.torso, roughness: 0.75 });
  const armMat = new THREE.MeshStandardMaterial({ color: member.colors.arm, roughness: 0.8 });
  const legMat = new THREE.MeshStandardMaterial({ color: member.colors.leg, roughness: 0.85 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x09090b });

  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.62, 0.24), legMat);
  legL.position.set(-0.13, 0.31, 0);
  legL.castShadow = true;

  const legR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.62, 0.24), legMat);
  legR.position.set(0.13, 0.31, 0);
  legR.castShadow = true;

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.68, 0.26), torsoMat);
  torso.position.set(0, 0.96, 0);
  torso.castShadow = true;

  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.64, 0.22), armMat);
  armL.position.set(-0.36, 0.96, 0);
  armL.castShadow = true;

  const armR = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.64, 0.22), armMat);
  armR.position.set(0.36, 0.96, 0);
  armR.castShadow = true;

  // Held weapon voxel bar
  const weaponMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.55, 0.1),
    new THREE.MeshStandardMaterial({
      color: member.colors.accent,
      emissive: member.colors.accent,
      emissiveIntensity: 0.28
    })
  );
  weaponMesh.position.set(0, -0.26, 0.22);
  weaponMesh.rotation.x = Math.PI * 0.32;
  armR.add(weaponMesh);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.46), headMat);
  head.position.set(0, 1.55, 0);
  head.castShadow = true;

  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.04), eyeMat);
  eyeL.position.set(-0.1, 0.02, 0.23);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.1;
  head.add(eyeL, eyeR);

  // Selection ring on grass beneath player
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.56, 24),
    new THREE.MeshBasicMaterial({
      color: member.colors.accent,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.3
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;

  // Invisible hit hitbox for easy touch/mouse selection
  const hitbox = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 2.1, 0.95),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitbox.position.y = 1.05;
  hitbox.userData.crewIndex = index;
  pickTargets.push(hitbox);

  root.add(legL, legR, torso, armL, armR, head, ring, hitbox);
  root.rotation.y = Math.atan2(-worldPos.x, -worldPos.z);
  scene.add(root);

  // Accessible HTML nametag synced to 3D projection
  const tag = document.createElement("button");
  tag.type = "button";
  tag.className = "crew-tag";
  tag.setAttribute("aria-label", `Inspect ${member.username}, ${member.role}`);
  tag.innerHTML = `<span class="dot" style="background:${member.colors.accent}"></span><span>${member.username}</span>`;
  tag.addEventListener("click", () => selectCrew(index, true));
  labelLayer.appendChild(tag);

  return {
    index,
    data: member,
    root,
    head,
    armL,
    armR,
    ring,
    tag,
    anchorY: groundY + 2.15,
    worldPos
  };
}

CREW_DATA.forEach((member, idx) => {
  crewEntries.push(createCrewAvatar(member, idx));
});

/* ---------------- UI Wiring: Crew Pills, Leaderboard, Hotbar, Profile ---------------- */
const crewPillsEl = document.getElementById("crewPills");
const scoreListEl = document.getElementById("scoreList");
const profilePanel = document.getElementById("profilePanel");
const sectionTitle = document.getElementById("sectionTitle");
const sectionText = document.getElementById("sectionText");
const sectionList = document.getElementById("sectionList");
const fpsBadge = document.getElementById("fpsBadge");

let activeCrewIndex = -1;
let cameraFly = null;

CREW_DATA.forEach((member, idx) => {
  const pill = document.createElement("button");
  pill.type = "button";
  pill.className = "crew-pill";
  pill.textContent = member.username;
  pill.addEventListener("click", () => selectCrew(idx, true));
  crewPillsEl.appendChild(pill);
});

SCOREBOARD_DATA.forEach((row) => {
  const li = document.createElement("li");
  li.className = "score-row";
  li.innerHTML = `<span class="score-cat">${row.category}</span><span class="score-player">${row.player}</span><span class="score-val">${row.stat}</span>`;
  li.addEventListener("click", () => {
    const idx = CREW_DATA.findIndex((c) => c.username === row.player);
    if (idx >= 0) selectCrew(idx, true);
  });
  scoreListEl.appendChild(li);
});

function flyCameraTo(targetVec, offsetVec) {
  if (reduceMotion) {
    controls.target.copy(targetVec);
    camera.position.copy(targetVec).add(offsetVec);
    controls.update();
    return;
  }
  cameraFly = {
    startPos: camera.position.clone(),
    endPos: targetVec.clone().add(offsetVec),
    startTarget: controls.target.clone(),
    endTarget: targetVec.clone(),
    t: 0
  };
}

function selectCrew(index, fly = true) {
  activeCrewIndex = index;
  const entry = crewEntries[index];
  if (!entry) return;

  crewEntries.forEach((e, i) => {
    e.tag.classList.toggle("active", i === index);
    e.ring.material.opacity = i === index ? 0.95 : 0.28;
    e.ring.scale.setScalar(i === index ? 1.25 : 1);
  });
  Array.from(crewPillsEl.children).forEach((el, i) => {
    el.classList.toggle("active", i === index);
  });

  const p = entry.data;
  document.getElementById("profileUsername").textContent = p.username;
  document.getElementById("profileName").textContent = p.displayName;
  document.getElementById("profileRole").textContent = p.role;
  document.getElementById("profileWeapon").textContent = p.weapon;
  document.getElementById("profileBiome").textContent = p.biome;
  document.getElementById("profileCoords").textContent = `X:${p.spawn.x * 16} Y:${
    world.heights[p.spawn.x][p.spawn.z] + 60
  } Z:${p.spawn.z * 16}`;
  document.getElementById("profileDescription").textContent = p.description;
  profilePanel.hidden = false;

  if (fly) {
    const focusPoint = new THREE.Vector3(
      entry.worldPos.x,
      world.heights[p.spawn.x][p.spawn.z] + 1.1,
      entry.worldPos.z
    );
    flyCameraTo(focusPoint, new THREE.Vector3(5.5, 4.4, 6.2));
  }
}

function closeProfileDrawer() {
  profilePanel.hidden = true;
  activeCrewIndex = -1;
  crewEntries.forEach((e) => {
    e.tag.classList.remove("active");
    e.ring.material.opacity = 0.28;
    e.ring.scale.setScalar(1);
  });
  Array.from(crewPillsEl.children).forEach((el) => el.classList.remove("active"));
}

document.getElementById("closeProfile").addEventListener("click", closeProfileDrawer);
document.getElementById("focusPlayerBtn").addEventListener("click", () => {
  if (activeCrewIndex >= 0) selectCrew(activeCrewIndex, true);
});
document.getElementById("nextPlayerBtn").addEventListener("click", () => {
  const next = (activeCrewIndex + 1) % crewEntries.length;
  selectCrew(next, true);
});
document.getElementById("resetCamBtn").addEventListener("click", () => {
  cameraFly = {
    startPos: camera.position.clone(),
    endPos: DEFAULT_CAM_POS.clone(),
    startTarget: controls.target.clone(),
    endTarget: DEFAULT_TARGET.clone(),
    t: 0
  };
});

// Hotbar Sections
const slotButtons = Array.from(document.querySelectorAll(".slot"));
const slotOrder = ["pvp", "exploration", "builders", "chaos", "profiles", "leaderboard"];

function activateSection(key) {
  const sec = SECTIONS[key];
  if (!sec) return;
  slotButtons.forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.section === key));
  });
  sectionTitle.textContent = sec.title;
  sectionText.textContent = sec.text;
  sectionList.innerHTML = "";
  sec.list.forEach((line) => {
    const li = document.createElement("li");
    li.textContent = line;
    sectionList.appendChild(li);
  });

  crewEntries.forEach((entry) => {
    const matched = sec.match(entry.data);
    entry.tag.classList.toggle("pulse", matched && key !== "profiles");
    if (matched && key !== "profiles") {
      setTimeout(() => entry.tag.classList.remove("pulse"), 1800);
    }
  });

  if (key === "leaderboard") {
    const lb = document.getElementById("leaderboardPanel");
    lb.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "nearest" });
  }
}

slotButtons.forEach((btn) => {
  btn.addEventListener("click", () => activateSection(btn.dataset.section));
});
activateSection("profiles");

// Keyboard shortcuts (1-6 hotbar, Escape closes profile)
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !profilePanel.hidden) {
    closeProfileDrawer();
    return;
  }
  const num = Number(e.key);
  if (num >= 1 && num <= 6) {
    activateSection(slotOrder[num - 1]);
  }
});

// Raycast picking on 3D crew avatars
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let pointerDownPos = { x: 0, y: 0 };

canvas.addEventListener("pointerdown", (e) => {
  pointerDownPos = { x: e.clientX, y: e.clientY };
});

canvas.addEventListener("pointerup", (e) => {
  if (Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y) > 6) return;
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(pickTargets, false);
  if (hits.length > 0) {
    selectCrew(hits[0].object.userData.crewIndex, true);
  }
});

/* ---------------- Shader Time-of-Day & Biome Weather Controls ---------------- */
let timeMode = "auto";
let weatherMode = "clear";

document.querySelectorAll("[data-time]").forEach((btn) => {
  btn.addEventListener("click", () => {
    timeMode = btn.dataset.time;
    document.querySelectorAll("[data-time]").forEach((b) => {
      b.setAttribute("aria-pressed", String(b === btn));
    });
  });
});

document.querySelectorAll("[data-weather]").forEach((btn) => {
  btn.addEventListener("click", () => {
    weatherMode = btn.dataset.weather;
    document.querySelectorAll("[data-weather]").forEach((b) => {
      b.setAttribute("aria-pressed", String(b === btn));
    });
    if (weatherMode === "rain") {
      weatherMat.color.setHex(0x93c5fd);
      weatherMat.size = 0.18;
      weatherMat.opacity = 0.85;
    } else if (weatherMode === "cherry") {
      weatherMat.color.setHex(0xf9a8d4);
      weatherMat.size = 0.26;
      weatherMat.opacity = 0.92;
    } else {
      weatherMat.color.setHex(0xfef08a);
      weatherMat.size = 0.22;
      weatherMat.opacity = 0.72;
    }
  });
});

// Mobile HUD drawer toggle
const hudToggle = document.getElementById("hudToggle");
const sideDock = document.getElementById("sideDock");
hudToggle.addEventListener("click", () => {
  const collapsed = sideDock.classList.toggle("collapsed");
  hudToggle.setAttribute("aria-expanded", String(!collapsed));
});

// Portal Overlay
const entryOverlay = document.getElementById("entryOverlay");
const enterBtn = document.getElementById("enterBtn");
enterBtn.addEventListener("click", () => {
  entryOverlay.classList.add("hidden");
});

/* ---------------- Cross-Universe Links ---------------- */
const REPOS = {
  heavenly: "Heaven",
  "heavenly-site": "Heavenly-site",
  thatminecraft: "Heavenly-",
  maxxing: "maxxing",
  aioutfit: "AiOutfit",
  legagme: "LegaGMe"
};
const inHub =
  window.location.pathname.includes("/modernization/packages/") &&
  window.location.pathname.includes("/files/");
document.querySelectorAll("[data-xlink]").forEach((a) => {
  const k = a.getAttribute("data-xlink");
  if (k === "hub") {
    a.href = inHub ? "../../../../hub/index.html" : "https://kbugga230209-png.github.io/API/";
  } else if (REPOS[k]) {
    a.href = inHub
      ? `../../${REPOS[k]}/files/index.html`
      : `https://kbugga230209-png.github.io/${REPOS[k]}/`;
  }
});

/* ---------------- Resize & Main Render Loop ---------------- */
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  if (renderer) renderer.setSize(window.innerWidth, window.innerHeight);
});

const daySkyColor = new THREE.Color(0x6ec4ff);
const sunsetSkyColor = new THREE.Color(0xf97316);
const nightSkyColor = new THREE.Color(0x050914);
const currentSky = new THREE.Color();
const projVec = new THREE.Vector3();

let prevTime = performance.now();
let frames = 0;
let fpsLast = prevTime;

function updateEnvironment(elapsedSec) {
  let angle = (elapsedSec / 95) * Math.PI * 2;
  if (timeMode === "noon") angle = Math.PI * 0.48;
  else if (timeMode === "sunset") angle = Math.PI * 0.04;
  else if (timeMode === "midnight") angle = Math.PI * 1.5;

  const sunElev = Math.sin(angle);
  const daylight = THREE.MathUtils.clamp(0.5 + sunElev * 0.55, 0.08, 1.0);
  const sunsetFactor = Math.pow(1 - Math.min(1, Math.abs(sunElev) * 3.2), 2);

  currentSky.copy(nightSkyColor).lerp(daySkyColor, daylight);
  if (sunsetFactor > 0.01) {
    currentSky.lerp(sunsetSkyColor, sunsetFactor * 0.55);
  }
  if (weatherMode === "rain") {
    currentSky.lerp(new THREE.Color(0x334155), 0.45);
  }

  scene.background.copy(currentSky);
  scene.fog.color.copy(currentSky);

  const orbRadius = 42;
  sunMesh.position.set(Math.cos(angle) * orbRadius, Math.sin(angle) * orbRadius, -12);
  moonMesh.position.set(
    Math.cos(angle + Math.PI) * orbRadius,
    Math.sin(angle + Math.PI) * orbRadius,
    -12
  );

  if (sunElev >= -0.08) {
    sunLight.position.set(Math.cos(angle) * 26, Math.max(4, Math.sin(angle) * 30), 14);
    sunLight.color.setHex(sunsetFactor > 0.35 ? 0xfdba74 : 0xfff4d6);
    sunLight.intensity = (weatherMode === "rain" ? 0.75 : 1.55) * daylight;
  } else {
    // Cool moonlit shadow pass
    sunLight.position.set(
      Math.cos(angle + Math.PI) * 22,
      Math.max(6, Math.sin(angle + Math.PI) * 26),
      -12
    );
    sunLight.color.setHex(0x93c5fd);
    sunLight.intensity = 0.38;
  }

  hemiLight.intensity = 0.25 + daylight * 0.58;
  starMat.opacity = THREE.MathUtils.clamp((0.38 - daylight) * 2.4, 0, 0.9);
  waterUniforms.uDaylight.value = daylight;

  // Torch flicker intensifies at night
  const nightBoost = 1.4 - daylight * 0.8;
  torchLights.forEach((pt, idx) => {
    const flicker = 0.88 + Math.sin(elapsedSec * 9 + idx * 2.1) * 0.14;
    pt.intensity = nightBoost * flicker;
    torchFlames[idx].scale.setScalar(0.9 + Math.sin(elapsedSec * 12 + idx) * 0.12);
  });
}

function updateParticlesAndAvatars(elapsedSec, dt) {
  if (!reduceMotion) {
    // Clouds gentle drift
    cloudGroup.children.forEach((c, idx) => {
      c.position.x += dt * (0.35 + idx * 0.06);
      if (c.position.x > 18) c.position.x = -18;
    });

    // Weather particles
    const arr = weatherGeo.attributes.position.array;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const ix = i * 3;
      if (weatherMode === "rain") {
        arr[ix + 1] -= dt * 16;
        if (arr[ix + 1] < 1) arr[ix + 1] = 19;
      } else if (weatherMode === "cherry") {
        arr[ix] += Math.sin(elapsedSec + i) * dt * 0.8;
        arr[ix + 1] -= dt * 1.9;
        if (arr[ix + 1] < 1.5) arr[ix + 1] = 18;
      } else {
        // Floating fireflies / overworld spores
        arr[ix + 1] += Math.sin(elapsedSec * 1.6 + i) * dt * 0.45;
      }
    }
    weatherGeo.attributes.position.needsUpdate = true;

    // Crew idle animations
    crewEntries.forEach((entry, i) => {
      const phase = elapsedSec * 2.1 + i * 1.3;
      entry.armL.rotation.x = Math.sin(phase) * 0.12;
      entry.armR.rotation.x = -Math.sin(phase) * 0.14;
      entry.head.rotation.y = Math.sin(elapsedSec * 0.9 + i * 2) * 0.22;
    });
  }

  // Project 3D nametags onto screen
  crewEntries.forEach((entry) => {
    projVec.set(entry.worldPos.x, entry.anchorY, entry.worldPos.z);
    projVec.project(camera);
    if (projVec.z > 1) {
      entry.tag.style.display = "none";
      return;
    }
    entry.tag.style.display = "flex";
    const sx = (projVec.x * 0.5 + 0.5) * window.innerWidth;
    const sy = (-projVec.y * 0.5 + 0.5) * window.innerHeight;
    entry.tag.style.left = `${sx.toFixed(1)}px`;
    entry.tag.style.top = `${sy.toFixed(1)}px`;
  });
}

function animate(now) {
  const dt = Math.min(0.05, (now - prevTime) / 1000);
  prevTime = now;
  const elapsedSec = now / 1000;

  if (cameraFly) {
    cameraFly.t = Math.min(1, cameraFly.t + dt * 2.2);
    const ease = 1 - Math.pow(1 - cameraFly.t, 3);
    camera.position.lerpVectors(cameraFly.startPos, cameraFly.endPos, ease);
    controls.target.lerpVectors(cameraFly.startTarget, cameraFly.endTarget, ease);
    if (cameraFly.t >= 1) cameraFly = null;
  }

  controls.update();
  waterUniforms.uTime.value = elapsedSec;
  updateEnvironment(elapsedSec);
  updateParticlesAndAvatars(elapsedSec, dt);

  if (renderer) renderer.render(scene, camera);

  frames++;
  if (now - fpsLast >= 1000) {
    fpsBadge.textContent = `${Math.round((frames * 1000) / (now - fpsLast))} FPS`;
    frames = 0;
    fpsLast = now;
  }

  requestAnimationFrame(animate);
}

requestAnimationFrame(animate);
