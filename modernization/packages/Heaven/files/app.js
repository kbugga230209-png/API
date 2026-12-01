/**
 * HEAVENLY (LigmaFire Persona) — 3D Celestial Halo & Monolith Choreography
 * Preserves 100% of the original words while adding real-time Three.js golden
 * orbital rings, obsidian icosahedron core, render-distance fog slider, 3D card
 * tilt, one-tap IGN/Discord copy, and optional WebAudio sub-bass drone.
 */
import * as THREE from "three";

const canvas = document.getElementById("haloCanvas");
const reduceMotion =
  window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let renderer = null;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
} catch {
  renderer = null;
}

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x080a10, 0.045);

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0, 0, 11);

scene.add(new THREE.AmbientLight(0xf6e7c1, 0.55));
const goldPoint = new THREE.PointLight(0xd4af37, 2.4, 28);
goldPoint.position.set(3, 4, 6);
scene.add(goldPoint);

const rig = new THREE.Group();
scene.add(rig);

// Central Obsidian Monolith Core
const core = new THREE.Mesh(
  new THREE.IcosahedronGeometry(1.45, 1),
  new THREE.MeshStandardMaterial({
    color: 0x0d1018,
    metalness: 0.85,
    roughness: 0.22,
    flatShading: true
  })
);
rig.add(core);

const wireCore = new THREE.Mesh(
  new THREE.IcosahedronGeometry(1.48, 1),
  new THREE.MeshBasicMaterial({ color: 0xd4af37, wireframe: true, transparent: true, opacity: 0.35 })
);
rig.add(wireCore);

// Celestial Golden Orbital Rings
const ringMat = new THREE.MeshStandardMaterial({
  color: 0xd4af37,
  emissive: 0x8b6914,
  emissiveIntensity: 0.35,
  metalness: 0.9,
  roughness: 0.2
});

const ring1 = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.025, 16, 100), ringMat);
ring1.rotation.x = Math.PI * 0.38;
const ring2 = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.018, 16, 100), ringMat);
ring2.rotation.y = Math.PI * 0.28;
ring2.rotation.x = -Math.PI * 0.22;
rig.add(ring1, ring2);

// Star Dust Field
const dustGeo = new THREE.BufferGeometry();
const dustCount = 320;
const dustPos = new Float32Array(dustCount * 3);
for (let i = 0; i < dustCount; i++) {
  dustPos[i * 3] = (Math.random() - 0.5) * 26;
  dustPos[i * 3 + 1] = (Math.random() - 0.5) * 26;
  dustPos[i * 3 + 2] = (Math.random() - 0.5) * 18;
}
dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
const dust = new THREE.Points(
  dustGeo,
  new THREE.PointsMaterial({ color: 0xf6e7c1, size: 0.06, transparent: true, opacity: 0.65 })
);
scene.add(dust);

let scrollProgress = 0;
let ptrX = 0;
let ptrY = 0;

window.addEventListener(
  "scroll",
  () => {
    const max = Math.max(1, document.body.scrollHeight - window.innerHeight);
    scrollProgress = window.scrollY / max;
  },
  { passive: true }
);

window.addEventListener(
  "pointermove",
  (e) => {
    ptrX = (e.clientX / window.innerWidth - 0.5) * 2;
    ptrY = (e.clientY / window.innerHeight - 0.5) * 2;
  },
  { passive: true }
);

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  if (renderer) renderer.setSize(window.innerWidth, window.innerHeight);
});

function animate(now) {
  const t = now * 0.001;
  if (!reduceMotion) {
    core.rotation.y = t * 0.22 + scrollProgress * 2.5;
    core.rotation.x = t * 0.14;
    wireCore.rotation.copy(core.rotation);
    ring1.rotation.z = t * 0.18 + scrollProgress * 1.8;
    ring2.rotation.z = -t * 0.14;
    rig.position.x += (ptrX * 0.55 - rig.position.x) * 0.05;
    rig.position.y += (-ptrY * 0.4 - rig.position.y) * 0.05;
    camera.position.z = 11 - scrollProgress * 3.2;
  }
  if (renderer) renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);

/* ---------------- Render Distance Slider -> Live 3D Fog Density ---------------- */
const chunkSlider = document.getElementById("chunkSlider");
const chunkLabel = document.getElementById("chunkLabel");
const chunkReadout = document.getElementById("chunkReadout");

chunkSlider.addEventListener("input", () => {
  const chunks = Number(chunkSlider.value);
  scene.fog.density = 0.02 + ((16 - chunks) / 14) * 0.14;
  if (chunks >= 11) {
    chunkLabel.textContent = `${chunks} Chunks · Rhythm Intact`;
    chunkReadout.textContent =
      "Long sightlines give the illusion of control — you still believe you dictate the engage.";
  } else if (chunks >= 6) {
    chunkLabel.textContent = `${chunks} Chunks · Spacing Fractured`;
    chunkReadout.textContent =
      "Angles tighten. Every forward step invites an off-axis counter-strafe before you register it.";
  } else {
    chunkLabel.textContent = `${chunks} Chunks · Zero Certainty`;
    chunkReadout.textContent =
      "Blind horizon. No warnings, no chat — by the time the silhouette renders, the exchange is already decided.";
  }
});

/* ---------------- 3D Tilt Cards ---------------- */
document.querySelectorAll("[data-tilt]").forEach((card) => {
  card.addEventListener("pointermove", (e) => {
    if (reduceMotion) return;
    const r = card.getBoundingClientRect();
    const nx = (e.clientX - r.left) / r.width - 0.5;
    const ny = (e.clientY - r.top) / r.height - 0.5;
    card.style.transform = `perspective(700px) rotateY(${(nx * 8).toFixed(2)}deg) rotateX(${(-ny * 8).toFixed(2)}deg)`;
  });
  card.addEventListener("pointerleave", () => {
    card.style.transform = "";
  });
});

/* ---------------- Copy IGN / Discord ---------------- */
document.querySelectorAll("[data-copy]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const val = btn.getAttribute("data-copy");
    if (navigator.clipboard) navigator.clipboard.writeText(val);
    const strong = btn.querySelector("strong");
    const prev = strong.textContent;
    strong.textContent = "Copied ✓";
    setTimeout(() => {
      strong.textContent = prev;
    }, 1300);
  });
});

/* ---------------- Optional WebAudio Atmospheric Drone ---------------- */
let audioCtx = null;
let osc = null;
let gainNode = null;
const droneBtn = document.getElementById("droneBtn");

droneBtn.addEventListener("click", () => {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audioCtx = new AC();
    osc = audioCtx.createOscillator();
    const osc2 = audioCtx.createOscillator();
    gainNode = audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.value = 55; // A1 sub-bass
    osc2.type = "triangle";
    osc2.frequency.value = 110.2;
    gainNode.gain.value = 0.035;
    osc.connect(gainNode);
    osc2.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    osc.start();
    osc2.start();
    droneBtn.setAttribute("aria-pressed", "true");
    droneBtn.textContent = "Drone: On";
    return;
  }
  if (audioCtx.state === "running") {
    audioCtx.suspend();
    droneBtn.setAttribute("aria-pressed", "false");
    droneBtn.textContent = "Drone: Off";
  } else {
    audioCtx.resume();
    droneBtn.setAttribute("aria-pressed", "true");
    droneBtn.textContent = "Drone: On";
  }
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
