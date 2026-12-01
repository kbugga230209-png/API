/**
 * LEGAGME — Unified Gym AI Notes (Restored Original App) + Crew Legacy Board
 * Features:
 * - Natural-language & Web Speech API multi-exercise parser + optional OpenRouter AI
 * - Epley 1RM calculator, tonnage tracking, rest timer, date-keyed persistence
 * - Interactive 3D Three.js Anatomical Muscle Activation Heatmap Rig
 * - Preserved Heavenly Crew Legacy Board with Seed 9337 crew records
 */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const WORKOUT_STORE_KEY = "gym-ai-notes.workouts.v2";
const API_KEY_STORE = "gym-ai-notes.openrouter-key.v1";
const LEGACY_STORE_KEY = "legagme.board.v2";

const MUSCLE_GROUPS = ["Chest", "Back", "Shoulders", "Arms", "Legs", "Core"];

const SEED_LEGACY = [
  { id: "pvp-412", title: "Obsidian Arena Crit Streak", player: "KushXWhore", cat: "PvP", current: 412, target: 500 },
  { id: "bld-187", title: "Cherry Grove Megabase Blueprints", player: "LifeIsALie_48", cat: "Builds", current: 187, target: 200 },
  { id: "tnt-512", title: "Crimson Rail TNT Detonations", player: "NOTXKUSHAL", cat: "Chaos", current: 512, target: 512 },
  { id: "exp-64", title: "Overworld & Nether Biomes Charted", player: "NotySmasui", cat: "Exploration", current: 64, target: 64 },
  { id: "trl-87", title: "Fishing-Rod Platform Yoinks", player: "Pearl fr", cat: "Chaos", current: 87, target: 100 },
  { id: "pce-40", title: "Lantern Waystones & Bee Sanctuaries", player: "Gigafire22", cat: "Builds", current: 40, target: 50 }
];

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/* ---------------- Local Persistence ---------------- */
function loadWorkouts() {
  try {
    return JSON.parse(window.localStorage.getItem(WORKOUT_STORE_KEY) || "{}");
  } catch (_) {
    return {};
  }
}

function saveWorkoutsMap(map) {
  window.localStorage.setItem(WORKOUT_STORE_KEY, JSON.stringify(map));
}

function loadLegacy() {
  try {
    const raw = window.localStorage.getItem(LEGACY_STORE_KEY);
    return raw ? JSON.parse(raw) : structuredClone(SEED_LEGACY);
  } catch (_) {
    return structuredClone(SEED_LEGACY);
  }
}

function saveLegacy(list) {
  window.localStorage.setItem(LEGACY_STORE_KEY, JSON.stringify(list));
}

/* ---------------- Deterministic Multi-Exercise NLP + Optional OpenRouter ---------------- */
function inferMuscleGroup(text) {
  const t = text.toLowerCase();
  const map = {
    Chest: ["bench", "chest", "push-up", "pushup", "incline press", "pec", "fly", "dip"],
    Back: ["row", "pulldown", "pull-up", "pullup", "chin-up", "deadlift", "lat", "t-bar"],
    Legs: ["squat", "lunge", "leg press", "leg curl", "extension", "calf", "rdl", "romanian", "glute", "hamstring"],
    Shoulders: ["shoulder", "overhead", "ohp", "lateral raise", "front raise", "rear delt", "shrug", "arnold"],
    Core: ["plank", "crunch", "ab ", "abs", "hanging leg", "cable crunch", "sit-up"],
    Arms: ["curl", "bicep", "tricep", "skull", "hammer", "pushdown"]
  };
  for (const [group, words] of Object.entries(map)) {
    if (words.some((w) => t.includes(w))) return group;
  }
  return "Arms";
}

function parseSingleClause(clause) {
  const text = clause.trim();
  let sets = 3;
  let reps = 10;
  let weightKg = 0;

  const xMatch = text.match(/(\d+)\s*[xX×]\s*(\d+)/);
  const setsRepsMatch = text.match(/(\d+)\s*sets?\s*(?:of\s*)?(\d+)\s*(?:reps?)?/i);
  if (xMatch) {
    sets = Number(xMatch[1]);
    reps = Number(xMatch[2]);
  } else if (setsRepsMatch) {
    sets = Number(setsRepsMatch[1]);
    reps = Number(setsRepsMatch[2]);
  }

  const weightMatch = text.match(/(?:at|@|\+)?\s*(\d+(?:\.\d+)?)\s*(kg|kgs|lb|lbs)/i);
  if (weightMatch) {
    const val = Number(weightMatch[1]);
    const unit = weightMatch[2].toLowerCase();
    weightKg = unit.startsWith("lb") ? Math.round(val * 0.453592 * 10) / 10 : val;
  }

  const cleaned = text
    .replace(/(?:at|@|\+)?\s*\d+(?:\.\d+)?\s*(?:kg|kgs|lb|lbs)/gi, "")
    .replace(/\d+\s*[xX×]\s*\d+/g, "")
    .replace(/\d+\s*sets?\s*(?:of\s*)?\d*\s*(?:reps?)?/gi, "")
    .replace(/\b(i did|today|logged|completed|for|sets|reps)\b/gi, "")
    .replace(/[,:-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const exercise = cleaned
    ? cleaned.replace(/\b\w/g, (c) => c.toUpperCase())
    : "Strength Movement";

  const epley1RM = weightKg > 0 ? Math.round(weightKg * (1 + Math.min(reps, 20) / 30)) : 0;

  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    exercise,
    muscle_group: inferMuscleGroup(text),
    sets: Math.max(1, Math.min(30, sets)),
    reps: Math.max(1, Math.min(100, reps)),
    weightKg,
    est1RM: epley1RM,
    createdAt: new Date().toISOString(),
    source: "local"
  };
}

async function parseWorkoutInput(rawText) {
  const clauses = rawText
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const apiKey = (window.localStorage.getItem(API_KEY_STORE) || "").trim();
  if (!apiKey || clauses.length > 1) {
    return clauses.map(parseSingleClause);
  }

  try {
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: "mistralai/mistral-7b-instruct",
        messages: [
          {
            role: "user",
            content: `Extract JSON {"exercise":"","muscle_group":"Chest|Back|Shoulders|Arms|Legs|Core","sets":3,"reps":10,"weightKg":0} from: ${rawText}`
          }
        ]
      })
    });
    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content || "";
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      const base = parseSingleClause(rawText);
      return [
        {
          ...base,
          exercise: parsed.exercise || base.exercise,
          muscle_group: MUSCLE_GROUPS.includes(parsed.muscle_group) ? parsed.muscle_group : base.muscle_group,
          sets: Number(parsed.sets) || base.sets,
          reps: Number(parsed.reps) || base.reps,
          weightKg: Number(parsed.weightKg) || base.weightKg,
          source: "ai"
        }
      ];
    }
  } catch (_) {
    // Graceful local fallback
  }
  return clauses.map(parseSingleClause);
}

/* ---------------- 3D Anatomical Muscle Activation Rig ---------------- */
const canvas = document.getElementById("muscleCanvas");
let renderer = null;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
} catch (_) {
  renderer = null;
}

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 40);
camera.position.set(0, 1.05, 3.8);

const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 0.95, 0);
controls.enablePan = false;
controls.enableDamping = true;

scene.add(new THREE.HemisphereLight(0xffffff, 0x0f172a, 0.9));
const dirLight = new THREE.DirectionalLight(0xffffff, 1.3);
dirLight.position.set(2, 4, 3);
scene.add(dirLight);

const rigGroup = new THREE.Group();
scene.add(rigGroup);

const neutralMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55 });
const muscleMats = {};
MUSCLE_GROUPS.forEach((g) => {
  muscleMats[g] = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    emissive: 0x10b981,
    emissiveIntensity: 0.05,
    roughness: 0.42
  });
});

// Head & Spine
const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 20, 20), neutralMat);
head.position.y = 1.68;
rigGroup.add(head);

// Chest (Anterior)
const chestL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.12), muscleMats.Chest);
chestL.position.set(-0.11, 1.34, 0.08);
const chestR = chestL.clone();
chestR.position.x = 0.11;
rigGroup.add(chestL, chestR);

// Core / Abs (Anterior)
const coreMesh = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.3, 0.11), muscleMats.Core);
coreMesh.position.set(0, 1.04, 0.06);
rigGroup.add(coreMesh);

// Back / Lats (Posterior)
const backMesh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 0.11), muscleMats.Back);
backMesh.position.set(0, 1.22, -0.07);
rigGroup.add(backMesh);

// Shoulders (Delts)
const deltGeo = new THREE.SphereGeometry(0.1, 16, 16);
const deltL = new THREE.Mesh(deltGeo, muscleMats.Shoulders);
deltL.position.set(-0.29, 1.4, 0);
const deltR = deltL.clone();
deltR.position.x = 0.29;
rigGroup.add(deltL, deltR);

// Arms (Biceps / Triceps)
const armGeo = new THREE.CylinderGeometry(0.068, 0.052, 0.5, 16);
const armL = new THREE.Mesh(armGeo, muscleMats.Arms);
armL.position.set(-0.32, 1.1, 0);
const armR = armL.clone();
armR.position.x = 0.32;
rigGroup.add(armL, armR);

// Legs (Quads / Hamstrings / Calves)
const legGeo = new THREE.CylinderGeometry(0.095, 0.068, 0.78, 18);
const legL = new THREE.Mesh(legGeo, muscleMats.Legs);
legL.position.set(-0.12, 0.46, 0);
const legR = legL.clone();
legR.position.x = 0.12;
rigGroup.add(legL, legR);

function resizeRig() {
  const rect = canvas.parentElement.getBoundingClientRect();
  if (rect.width <= 0) return;
  camera.aspect = rect.width / Math.max(1, rect.height);
  camera.updateProjectionMatrix();
  if (renderer) renderer.setSize(rect.width, rect.height);
}
resizeRig();
window.addEventListener("resize", resizeRig);

function animateRig() {
  controls.update();
  rigGroup.rotation.y += 0.004;
  if (renderer) renderer.render(scene, camera);
  requestAnimationFrame(animateRig);
}
requestAnimationFrame(animateRig);

/* ---------------- Render State & Heatmaps ---------------- */
function refreshUI() {
  const map = loadWorkouts();
  const legacyList = loadLegacy();
  const tKey = todayKey();
  document.getElementById("todayDateBadge").textContent = tKey;

  let allEntries = [];
  Object.entries(map).forEach(([dateKey, arr]) => {
    arr.forEach((w) => allEntries.push({ ...w, dateKey }));
  });

  const todayEntries = map[tKey] || [];
  const todaySets = todayEntries.reduce((s, w) => s + (w.sets || 0), 0);
  const totalTonnage = allEntries.reduce(
    (s, w) => s + (w.sets || 0) * (w.reps || 0) * (w.weightKg || 0),
    0
  );
  const legacyXP = legacyList.reduce((s, q) => s + Math.min(q.current, q.target) * 2, 0);

  document.getElementById("kpiLifts").textContent = String(allEntries.length);
  document.getElementById("kpiSets").textContent = String(todaySets);
  document.getElementById("kpiVolume").textContent = `${Math.round(totalTonnage).toLocaleString()} kg`;
  document.getElementById("kpiLegacy").textContent = legacyXP.toLocaleString();

  // Muscle set counts
  const setByMuscle = Object.fromEntries(MUSCLE_GROUPS.map((g) => [g, 0]));
  allEntries.forEach((w) => {
    if (setByMuscle[w.muscle_group] !== undefined) {
      setByMuscle[w.muscle_group] += w.sets || 0;
    }
  });

  const legendEl = document.getElementById("muscleLegend");
  legendEl.innerHTML = "";
  MUSCLE_GROUPS.forEach((g) => {
    const setsCount = setByMuscle[g];
    const heat = Math.min(1, setsCount / 14);
    muscleMats[g].color.setHex(setsCount > 0 ? 0x065f46 : 0x1e293b);
    muscleMats[g].emissive.setHex(heat > 0.75 ? 0xf59e0b : 0x10b981);
    muscleMats[g].emissiveIntensity = 0.08 + heat * 0.85;

    const pill = document.createElement("span");
    pill.className = "muscle-pill";
    pill.textContent = `${g}: ${setsCount} sets`;
    legendEl.appendChild(pill);
  });

  // Today's list
  const todayListEl = document.getElementById("todayList");
  todayListEl.innerHTML = "";
  if (!todayEntries.length) {
    todayListEl.innerHTML = `<div class="workout-card" style="color:var(--muted)">No lifts logged today yet — click a sample chip above or type your first exercise.</div>`;
  } else {
    todayEntries
      .slice()
      .reverse()
      .forEach((w) => {
        todayListEl.appendChild(createWorkoutRow(tKey, w));
      });
  }

  // Full Archive
  const histEl = document.getElementById("historyContainer");
  histEl.innerHTML = "";
  const sortedDates = Object.keys(map).sort().reverse();
  if (!sortedDates.length) {
    histEl.innerHTML = `<div class="workout-card" style="color:var(--muted)">Your workout archive is empty.</div>`;
  } else {
    sortedDates.forEach((dKey) => {
      (map[dKey] || []).forEach((w) => {
        histEl.appendChild(createWorkoutRow(dKey, w, true));
      });
    });
  }

  // Crew Legacy Board
  const legGrid = document.getElementById("legacyGrid");
  legGrid.innerHTML = "";
  legacyList.forEach((q, idx) => {
    const pct = Math.min(100, Math.round((q.current / Math.max(1, q.target)) * 100));
    const done = q.current >= q.target;
    const card = document.createElement("div");
    card.className = `legacy-card${done ? " done" : ""}`;
    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;font-size:11px;color:var(--muted);text-transform:uppercase">
        <span>${q.cat}</span>
        <span style="color:var(--gold-hi)">${q.player}</span>
      </div>
      <h3 style="font-size:15px;margin-top:6px">${q.title}</h3>
      <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
      <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--muted)">
        <span>${q.current} / ${q.target}</span>
        <span>${pct}%</span>
      </div>
      <div style="display:flex;gap:6px;margin-top:12px">
        <button type="button" class="chip" data-act="inc1">+1</button>
        <button type="button" class="chip" data-act="inc10">+10</button>
        <button type="button" class="chip" data-act="dec1">-1</button>
      </div>
    `;
    card.querySelector('[data-act="inc1"]').addEventListener("click", () => updateLegacyProgress(idx, 1));
    card.querySelector('[data-act="inc10"]').addEventListener("click", () => updateLegacyProgress(idx, 10));
    card.querySelector('[data-act="dec1"]').addEventListener("click", () => updateLegacyProgress(idx, -1));
    legGrid.appendChild(card);
  });
}

function createWorkoutRow(dateKey, w, showDate = false) {
  const row = document.createElement("div");
  row.className = "workout-card";
  const weightInfo = w.weightKg > 0 ? ` · ${w.weightKg} kg (Est 1RM: ${w.est1RM} kg)` : "";
  row.innerHTML = `
    <div>
      <div style="font-weight:700;font-size:15px">${w.exercise}</div>
      <div class="workout-meta">
        <span class="tag-badge">${w.muscle_group}</span>
        <span>${w.sets} sets × ${w.reps} reps${weightInfo}</span>
        ${showDate ? `<span>· ${dateKey}</span>` : ""}
      </div>
    </div>
    <button type="button" class="chip" aria-label="Delete workout">Delete</button>
  `;
  row.querySelector("button").addEventListener("click", () => {
    const map = loadWorkouts();
    map[dateKey] = (map[dateKey] || []).filter((item) => item.id !== w.id);
    if (!map[dateKey].length) delete map[dateKey];
    saveWorkoutsMap(map);
    refreshUI();
  });
  return row;
}

function updateLegacyProgress(idx, delta) {
  const list = loadLegacy();
  if (!list[idx]) return;
  list[idx].current = Math.max(0, list[idx].current + delta);
  saveLegacy(list);
  refreshUI();
}

/* ---------------- Event Listeners ---------------- */
document.querySelectorAll("[data-sample]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const inp = document.getElementById("workoutInput");
    inp.value = inp.value ? `${inp.value}, ${btn.dataset.sample}` : btn.dataset.sample;
  });
});

document.getElementById("workoutForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const inp = document.getElementById("workoutInput");
  const raw = inp.value.trim();
  if (!raw) return;

  const statusEl = document.getElementById("parseStatus");
  statusEl.textContent = "Parsing workout…";
  const parsedList = await parseWorkoutInput(raw);
  const map = loadWorkouts();
  const tKey = todayKey();
  map[tKey] = [...(map[tKey] || []), ...parsedList];
  saveWorkoutsMap(map);
  inp.value = "";
  statusEl.textContent = `Logged ${parsedList.length} exercise${parsedList.length > 1 ? "s" : ""} ✓`;
  refreshUI();
});

// Web Speech API Dictation
const voiceBtn = document.getElementById("voiceBtn");
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
if (SpeechRecognition) {
  const rec = new SpeechRecognition();
  rec.lang = "en-US";
  rec.interimResults = false;
  rec.onresult = (ev) => {
    const transcript = ev.results?.[0]?.[0]?.transcript || "";
    const inp = document.getElementById("workoutInput");
    inp.value = inp.value ? `${inp.value}, ${transcript}` : transcript;
  };
  rec.onend = () => {
    voiceBtn.classList.remove("recording");
    voiceBtn.textContent = "🎙️ Voice Dictate";
  };
  voiceBtn.addEventListener("click", () => {
    voiceBtn.classList.add("recording");
    voiceBtn.textContent = "Listening…";
    rec.start();
  });
} else {
  voiceBtn.addEventListener("click", () => {
    document.getElementById("parseStatus").textContent =
      "Speech dictation requires Chrome/Edge/Safari — type or tap sample chips above.";
  });
}

// Optional OpenRouter API Key Modal Prompt
document.getElementById("apiKeyBtn").addEventListener("click", () => {
  const current = window.localStorage.getItem(API_KEY_STORE) || "";
  const next = window.prompt(
    "Optional OpenRouter API Key (stored locally in your browser; leave blank for instant local NLP parser):",
    current
  );
  if (next !== null) {
    if (next.trim()) window.localStorage.setItem(API_KEY_STORE, next.trim());
    else window.localStorage.removeItem(API_KEY_STORE);
  }
});

// Rest Timer
let restRemaining = 90;
let restInterval = null;
const timerDisplay = document.getElementById("timerDisplay");
const timerToggleBtn = document.getElementById("timerToggleBtn");

function renderTimer() {
  const m = String(Math.floor(restRemaining / 60)).padStart(2, "0");
  const s = String(restRemaining % 60).padStart(2, "0");
  timerDisplay.textContent = `${m}:${s}`;
}

document.querySelectorAll("[data-rest]").forEach((btn) => {
  btn.addEventListener("click", () => {
    restRemaining = Number(btn.dataset.rest);
    renderTimer();
  });
});

timerToggleBtn.addEventListener("click", () => {
  if (restInterval) {
    clearInterval(restInterval);
    restInterval = null;
    timerToggleBtn.textContent = "Start";
    return;
  }
  timerToggleBtn.textContent = "Pause";
  restInterval = setInterval(() => {
    restRemaining = Math.max(0, restRemaining - 1);
    renderTimer();
    if (restRemaining === 0) {
      clearInterval(restInterval);
      restInterval = null;
      timerToggleBtn.textContent = "Done!";
    }
  }, 1000);
});

// Tabs
const tabs = [
  ["tabGymBtn", "viewGym"],
  ["tabHistoryBtn", "viewHistory"],
  ["tabLegacyBtn", "viewLegacy"]
];
tabs.forEach(([btnId, viewId]) => {
  document.getElementById(btnId).addEventListener("click", () => {
    tabs.forEach(([b, v]) => {
      document.getElementById(b).setAttribute("aria-selected", String(b === btnId));
      document.getElementById(v).hidden = b !== btnId;
    });
    if (btnId === "tabGymBtn") setTimeout(resizeRig, 40);
  });
});

// Legacy Board Controls
document.getElementById("addQuestBtn").addEventListener("click", () => {
  const title = window.prompt("Milestone title:");
  if (!title) return;
  const player = window.prompt("Player / Athlete name:", "LigmaFire") || "LigmaFire";
  const target = Math.max(1, Number(window.prompt("Target count:", "100")) || 100);
  const list = loadLegacy();
  list.unshift({ id: String(Date.now()), title, player, cat: "Milestone", current: 0, target });
  saveLegacy(list);
  refreshUI();
});

document.getElementById("resetLegacyBtn").addEventListener("click", () => {
  saveLegacy(structuredClone(SEED_LEGACY));
  refreshUI();
});

// JSON Backup Export / Import
document.getElementById("exportBtn").addEventListener("click", () => {
  const payload = {
    exportedAt: new Date().toISOString(),
    workouts: loadWorkouts(),
    legacy: loadLegacy()
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "legagme-backup.json";
  a.click();
});

document.getElementById("importBtn").addEventListener("click", () => {
  document.getElementById("importInput").click();
});

document.getElementById("importInput").addEventListener("change", (e) => {
  const f = e.target.files?.[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const data = JSON.parse(String(r.result));
      if (data.workouts) saveWorkoutsMap(data.workouts);
      if (data.legacy) saveLegacy(data.legacy);
      refreshUI();
    } catch (_) {
      alert("Invalid backup JSON.");
    }
  };
  r.readAsText(f);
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
const inHub = window.location.pathname.includes("/sites/") || window.location.pathname.includes("/packages/");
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

refreshUI();
