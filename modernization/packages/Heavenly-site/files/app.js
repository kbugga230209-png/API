/**
 * HEAVENLY — Tactical Dossier
 * 1. Three.js 3D Crimson Tactical Wave Grid in background
 * 2. Interactive Entry-Angle & Spacing Dominance Simulator (illustrating "You step forward. He steps sideways.")
 * 3. Preserved identity copy + 1-tap Discord copy + Universe cross-links
 */
import * as THREE from "three";

const bgCanvas = document.getElementById("vectorCanvas");
const reduceMotion =
  window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let renderer = null;
try {
  renderer = new THREE.WebGLRenderer({ canvas: bgCanvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
} catch {
  renderer = null;
}

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 6.5, 14);
camera.lookAt(0, 0, 0);

const planeGeo = new THREE.PlaneGeometry(36, 26, 36, 26);
planeGeo.rotateX(-Math.PI / 2);
const basePos = planeGeo.attributes.position.array.slice();

const planeMat = new THREE.MeshBasicMaterial({
  color: 0xdc2626,
  wireframe: true,
  transparent: true,
  opacity: 0.16
});
const waveGrid = new THREE.Mesh(planeGeo, planeMat);
waveGrid.position.y = -2.5;
scene.add(waveGrid);

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  if (renderer) renderer.setSize(window.innerWidth, window.innerHeight);
});

function animateBg(now) {
  const t = now * 0.0012;
  if (!reduceMotion) {
    const arr = planeGeo.attributes.position.array;
    for (let i = 0; i < arr.length; i += 3) {
      const x = basePos[i];
      const z = basePos[i + 2];
      arr[i + 1] = Math.sin(x * 0.35 + t) * 0.45 + Math.cos(z * 0.4 + t * 0.9) * 0.35;
    }
    planeGeo.attributes.position.needsUpdate = true;
  }
  if (renderer) renderer.render(scene, camera);
  requestAnimationFrame(animateBg);
}
requestAnimationFrame(animateBg);

/* ---------------- Tactical Entry & Spacing Simulator ---------------- */
const duelCanvas = document.getElementById("duelCanvas");
const dCtx = duelCanvas.getContext("2d");
const simCaption = document.getElementById("simCaption");
const tempoReadout = document.getElementById("tempoReadout");

const challenger = { x: 140, y: 105 };
const heavenlyBot = { x: 340, y: 105 };
let targetPtr = { x: 140, y: 105 };

function resizeDuel() {
  const rect = duelCanvas.getBoundingClientRect();
  duelCanvas.width = Math.max(300, Math.floor(rect.width));
  duelCanvas.height = 210;
  challenger.x = duelCanvas.width * 0.28;
  heavenlyBot.x = duelCanvas.width * 0.7;
  targetPtr.x = challenger.x;
}
resizeDuel();
window.addEventListener("resize", resizeDuel);

duelCanvas.addEventListener("pointermove", (e) => {
  const r = duelCanvas.getBoundingClientRect();
  targetPtr.x = Math.max(24, Math.min(duelCanvas.width - 24, e.clientX - r.left));
  targetPtr.y = Math.max(24, Math.min(duelCanvas.height - 24, e.clientY - r.top));
});

function stepDuel(now) {
  const W = duelCanvas.width;
  const H = duelCanvas.height;

  challenger.x += (targetPtr.x - challenger.x) * 0.16;
  challenger.y += (targetPtr.y - challenger.y) * 0.16;

  // Heavenly maintains exact 135px spacing & flanks 38deg off-axis around center
  const dx = heavenlyBot.x - challenger.x;
  const dy = heavenlyBot.y - challenger.y;
  const baseAngle = Math.atan2(dy, dx) + 0.42 * Math.sin(now * 0.0022);
  const desiredR = 132;
  let idealX = challenger.x + Math.cos(baseAngle) * desiredR;
  let idealY = challenger.y + Math.sin(baseAngle) * desiredR;

  idealX = Math.max(32, Math.min(W - 32, idealX));
  idealY = Math.max(32, Math.min(H - 32, idealY));

  heavenlyBot.x += (idealX - heavenlyBot.x) * 0.14;
  heavenlyBot.y += (idealY - heavenlyBot.y) * 0.14;

  const actualDist = Math.hypot(heavenlyBot.x - challenger.x, heavenlyBot.y - challenger.y);
  tempoReadout.textContent = `SPACING: ${Math.round(actualDist)}u · ANGLE LOCK`;

  if (actualDist < 105) {
    simCaption.textContent =
      "Over-extension punished — Heavenly pivoted off-axis before your forward step finished.";
  } else {
    simCaption.textContent =
      "Entry vector monitored — Heavenly holds optimal 132u counter-strafe spacing.";
  }

  // Render tactical radar arena
  dCtx.clearRect(0, 0, W, H);
  dCtx.strokeStyle = "rgba(255,255,255,0.05)";
  for (let gx = 0; gx < W; gx += 32) {
    dCtx.beginPath();
    dCtx.moveTo(gx, 0);
    dCtx.lineTo(gx, H);
    dCtx.stroke();
  }
  for (let gy = 0; gy < H; gy += 32) {
    dCtx.beginPath();
    dCtx.moveTo(0, gy);
    dCtx.lineTo(W, gy);
    dCtx.stroke();
  }

  // Spacing ring around Heavenly
  dCtx.strokeStyle = "rgba(220, 38, 38, 0.28)";
  dCtx.setLineDash([5, 5]);
  dCtx.beginPath();
  dCtx.arc(heavenlyBot.x, heavenlyBot.y, desiredR, 0, Math.PI * 2);
  dCtx.stroke();
  dCtx.setLineDash([]);

  // Sightline vector
  dCtx.strokeStyle = "rgba(248, 113, 113, 0.55)";
  dCtx.beginPath();
  dCtx.moveTo(challenger.x, challenger.y);
  dCtx.lineTo(heavenlyBot.x, heavenlyBot.y);
  dCtx.stroke();

  // Challenger node
  dCtx.fillStyle = "#94a3b8";
  dCtx.beginPath();
  dCtx.arc(challenger.x, challenger.y, 7, 0, Math.PI * 2);
  dCtx.fill();
  dCtx.fillStyle = "rgba(255,255,255,0.65)";
  dCtx.font = "11px monospace";
  dCtx.fillText("YOU", challenger.x - 11, challenger.y - 12);

  // Heavenly node
  dCtx.fillStyle = "#dc2626";
  dCtx.shadowColor = "#dc2626";
  dCtx.shadowBlur = 14;
  dCtx.beginPath();
  dCtx.arc(heavenlyBot.x, heavenlyBot.y, 8.5, 0, Math.PI * 2);
  dCtx.fill();
  dCtx.shadowBlur = 0;
  dCtx.fillStyle = "#fca5a5";
  dCtx.fillText("HEAVENLY", heavenlyBot.x - 28, heavenlyBot.y - 13);

  requestAnimationFrame(stepDuel);
}
requestAnimationFrame(stepDuel);

/* ---------------- Copy Discord & Cross-Links ---------------- */
const copyBtn = document.getElementById("copyDiscordBtn");
copyBtn.addEventListener("click", () => {
  const val = copyBtn.getAttribute("data-copy");
  if (navigator.clipboard) navigator.clipboard.writeText(val);
  copyBtn.textContent = "Copied ✓";
  setTimeout(() => {
    copyBtn.textContent = "Copy";
  }, 1400);
});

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
