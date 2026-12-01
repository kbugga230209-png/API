/**
 * AI Outfit Finder — 3D Proportioned Mannequin Stylist & Wardrobe Engine
 * Dynamically scales a 3D Three.js mannequin to user Height (cm) & Weight (kg),
 * layers 3D garments colored to the curated palette, supports per-slot locking,
 * Lookbook persistence, and Indian-market ₹ budget tiers.
 */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const STORAGE_KEY = "aioutfit.lookbook.v2";

const CATALOGUE = {
  Streetwear: {
    colors: { top: "#1f2937", layer: "#991b1b", bottom: "#111827", shoes: "#f5f5f4", acc: "#d4d4d8" },
    palette: [["Jet", "#111827"], ["Slate", "#374151"], ["Crimson", "#991b1b"], ["Bone", "#f5f5f4"]],
    top: {
      budget: [["Heavyweight oversized graphic tee", 599], ["Acid-wash drop-shoulder tee", 649]],
      midrange: [["280 GSM boxy knit tee", 1399], ["Loopback pullover hoodie", 1999]],
      premium: [["420 GSM French-terry hoodie", 3999], ["Cut-and-sew graphic crew", 3499]]
    },
    layer: {
      budget: [["Nylon coach overshirt", 999]],
      midrange: [["Contrast-sleeve varsity jacket", 2699]],
      premium: [["Melton wool varsity jacket", 6499]]
    },
    bottom: {
      budget: [["Relaxed black ripstop cargos", 999], ["Baggy washed denim", 1099]],
      midrange: [["Parachute toggle cargos", 1999], ["Wide-leg carpenter jeans", 2299]],
      premium: [["Japanese selvedge wide denim", 5299], ["Articulated utility pants", 4699]]
    },
    shoes: {
      budget: [["Canvas high-top sneakers", 899], ["Chunky monochrome trainers", 1299]],
      midrange: [["Retro leather court sneakers", 3199], ["Suede skate lows", 2699]],
      premium: [["Heritage leather retro runners", 8999], ["Tumbled leather high-tops", 7999]]
    },
    accessory: {
      budget: [["Brushed steel Cuban chain", 299], ["Ribbed fisherman beanie", 299]],
      midrange: [["Ripstop crossbody sling + cap", 899], ["Sterling-plated ring stack", 799]],
      premium: [["925 sterling silver chain", 2499], ["Structured leather mini-messenger", 3299]]
    },
    tips: [
      "Balance volume: wide cargos pair sharpest with a cropped boxy hem hitting right at the hip bone.",
      "Match hardware tones — silver chain with silver zipper pulls and watch case."
    ]
  },
  Minimal: {
    colors: { top: "#f5f5f4", layer: "#78716c", bottom: "#292524", shoes: "#fafaf9", acc: "#a8a29e" },
    palette: [["Chalk", "#f5f5f4"], ["Warm Taupe", "#78716c"], ["Espresso", "#292524"], ["Steel", "#a8a29e"]],
    top: {
      budget: [["Supima crew-neck tee — chalk", 549], ["Textured rib-knit tee", 599]],
      midrange: [["Mercerized cotton knit polo", 1499], ["Linen-blend band-collar shirt", 1699]],
      premium: [["Silk-cotton fine gauge knit", 3499], ["Extra-fine Merino crew", 4499]]
    },
    layer: {
      budget: [["Unstructured cotton overshirt", 999]],
      midrange: [["Matte twill Harrington jacket", 2499]],
      premium: [["Unlined wool-cashmere chore coat", 6999]]
    },
    bottom: {
      budget: [["Tapered stone chinos", 999], ["Straight charcoal trousers", 1099]],
      midrange: [["Pleated tailored trousers", 2199], ["Raw ecru straight denim", 2399]],
      premium: [["Tropical wool pleated trousers", 5499], ["Italian linen-wool slacks", 5999]]
    },
    shoes: {
      budget: [["Clean white low-profile sneakers", 999], ["Suede-look penny loafers", 1199]],
      midrange: [["Full-grain minimalist sneakers", 3499], ["Unlined suede loafers", 3199]],
      premium: [["Calfskin Margom-sole sneakers", 8999], ["Blake-stitched leather loafers", 8499]]
    },
    accessory: {
      budget: [["Minimal brushed dial watch", 499], ["Matte leather belt", 349]],
      midrange: [["Sapphire-coated dress watch", 1899], ["Woven leather belt", 799]],
      premium: [["Automatic steel field watch", 6499], ["Full-grain Bridle belt", 1799]]
    },
    tips: [
      "Three tonal shades max — crisp pressing and exact shoulder-seam alignment create the luxury read.",
      "Hem trousers to a single light kiss on top of the shoe with zero puddling."
    ]
  },
  Formal: {
    colors: { top: "#f8fafc", layer: "#0f172a", bottom: "#1e293b", shoes: "#09090b", acc: "#7f1d1d" },
    palette: [["Midnight Navy", "#0f172a"], ["Crisp Ice", "#f8fafc"], ["Charcoal", "#1e293b"], ["Oxblood", "#7f1d1d"]],
    top: {
      budget: [["Poplin spread-collar shirt", 749], ["Sky pinpoint Oxford shirt", 799]],
      midrange: [["Two-ply non-iron twill shirt", 1799], ["Herringbone formal shirt", 1999]],
      premium: [["Giza cotton French-cuff shirt", 4299], ["Custom-measured royal Oxford", 4699]]
    },
    layer: {
      budget: [["Structured navy slim blazer", 2199]],
      midrange: [["Wool-blend peak-lapel jacket", 4699]],
      premium: [["Half-canvas Super 110s wool blazer", 11499]]
    },
    bottom: {
      budget: [["Flat-front charcoal dress trousers", 1099]],
      midrange: [["Side-tab tailored wool-blend slacks", 2499]],
      premium: [["High-twist pure wool trousers", 5999]]
    },
    shoes: {
      budget: [["Cap-toe black Oxford shoes", 1399]],
      midrange: [["Burnished leather double-monk straps", 3699]],
      premium: [["Goodyear-welted calfskin Oxfords", 10499]]
    },
    accessory: {
      budget: [["Grenadine-weave tie + pocket square", 399]],
      midrange: [["Mulberry silk tie + leather dress belt", 1499]],
      premium: [["Hand-rolled silk square + dress watch", 5999]]
    },
    tips: [
      "Always match leather tones: black belt with black Oxfords, dark brown with oxblood/tan.",
      "Let 1.2 cm of shirt cuff show cleanly beyond your blazer sleeve."
    ]
  },
  Gym: {
    colors: { top: "#18181b", layer: "#27272a", bottom: "#09090b", shoes: "#10b981", acc: "#52525b" },
    palette: [["Obsidian", "#09090b"], ["Graphite", "#27272a"], ["Volt Mint", "#10b981"], ["Steel", "#71717a"]],
    top: {
      budget: [["Mesh-panel dry-fit tee", 449], ["Raglan compression top", 499]],
      midrange: [["Seamless engineered knit tee", 1099], ["Perforated stringer + pump cover", 1299]],
      premium: [["Silver-ion anti-odor compression tee", 2499], ["4-way stretch quarter-zip", 2699]]
    },
    layer: {
      budget: [["Lightweight windbreaker", 799]],
      midrange: [["Scuba-knit gym hoodie", 1899]],
      premium: [["Articulated thermal track jacket", 3999]]
    },
    bottom: {
      budget: [["5-inch quick-dry training shorts", 499], ["Tapered poly joggers", 649]],
      midrange: [["2-in-1 liner shorts with phone pocket", 1299], ["4-way stretch joggers", 1499]],
      premium: [["Laser-perforated squat shorts", 2799], ["Technical tapered track pants", 3299]]
    },
    shoes: {
      budget: [["Flat-sole canvas lifters", 799], ["Cushioned daily trainers", 1199]],
      midrange: [["Dual-density cross-trainers", 2999]],
      premium: [["Stabilized heel metcon / lifting shoes", 7999]]
    },
    accessory: {
      budget: [["Cotton wrist wraps + shaker", 299]],
      midrange: [["Matte duffle bag + lifting straps", 1199]],
      premium: [["Ballistic nylon gym pack + sport tracker strap", 2999]]
    },
    tips: [
      "Deadlifts & squats need flat, non-compressible soles; save soft foam runners for cardio days.",
      "5-inch or 7-inch inseam shorts hit above the knee for clean quad mobility and proportion."
    ]
  },
  "Old Money": {
    colors: { top: "#fef3c7", layer: "#1e3a8a", bottom: "#f5f5f4", shoes: "#78350f", acc: "#92400e" },
    palette: [["Cream", "#fef3c7"], ["Regatta Navy", "#1e3a8a"], ["Ivory Linen", "#f5f5f4"], ["Cognac Suede", "#78350f"]],
    top: {
      budget: [["Johnny-collar knit polo — cream", 699], ["Pure cotton Oxford shirt", 799]],
      midrange: [["Cable-knit polo shirt", 1699], ["Irish-linen relaxed shirt", 1999]],
      premium: [["Long-staple piqué knit polo", 3999], ["Pure Belgian linen shirt", 4499]]
    },
    layer: {
      budget: [["Cotton cricket sweater (draped)", 999]],
      midrange: [["Navy hopsack blazer", 3699]],
      premium: [["Cashmere-merino V-neck + unstructured jacket", 8499]]
    },
    bottom: {
      budget: [["Ecru straight chinos", 999]],
      midrange: [["High-waisted pleated linen trousers", 2299]],
      premium: [["Gurkha-waist cream tailored trousers", 5499]]
    },
    shoes: {
      budget: [["Cognac tassel-look loafers", 1199]],
      midrange: [["Snuff suede penny loafers", 3299]],
      premium: [["Hand-sewn Italian suede Belgian loafers", 8999]]
    },
    accessory: {
      budget: [["Tortoiseshell sunglasses + braided belt", 499]],
      midrange: [["Tank-case leather strap watch", 1999]],
      premium: [["Acetate polarized frames + calfskin watch", 5499]]
    },
    tips: [
      "Zero visible giant logos — texture (linen, cable knit, suede) carries the entire aesthetic.",
      "Wear loafers with invisible no-show liners and a slight ankle break."
    ]
  },
  Party: {
    colors: { top: "#4c0519", layer: "#09090b", bottom: "#18181b", shoes: "#09090b", acc: "#eab308" },
    palette: [["Black Onyx", "#09090b"], ["Bordeaux", "#4c0519"], ["Charcoal Satin", "#18181b"], ["Champagne Gold", "#eab308"]],
    top: {
      budget: [["Satin-touch Cuban collar shirt", 699], ["Sheer-stripe black knit shirt", 749]],
      midrange: [["Viscose drape camp-collar shirt", 1599], ["Textured jacquard evening shirt", 1899]],
      premium: [["Silk-blend shadow-stripe shirt", 4199], ["Velvet-trim evening shirt", 4599]]
    },
    layer: {
      budget: [["Faux-leather biker jacket", 1499]],
      midrange: [["Cropped suede-finish trucker jacket", 3299]],
      premium: [["Full-grain lambskin moto / cropped blazer", 8999]]
    },
    bottom: {
      budget: [["Jet-black slim-straight jeans", 999]],
      midrange: [["Flared-hem tailored black trousers", 2199]],
      premium: [["Wool-mohair evening trousers", 5299]]
    },
    shoes: {
      budget: [["Sleek black Chelsea boots", 1399]],
      midrange: [["Stacked-heel leather Chelsea boots", 3599]],
      premium: [["Goodyear-welted Jodhpur / Wyatt boots", 9499]]
    },
    accessory: {
      budget: [["Subtle pendant chain + signet ring", 349]],
      midrange: [["Eau de Parfum + brushed metal cuff", 1499]],
      premium: [["Niche evening EDP + sterling signet", 4999]]
    },
    tips: [
      "Evening lighting rewards sheen contrast: pair matte wool trousers with a subtle drape shirt and polished boots.",
      "Two sprays of warm woody/amber fragrance on pulse points — never overspray."
    ]
  },
  Techwear: {
    colors: { top: "#111827", layer: "#064e3b", bottom: "#09090b", shoes: "#1f2937", acc: "#10b981" },
    palette: [["Stealth Black", "#09090b"], ["Olive Storm", "#064e3b"], ["Gunmetal", "#1f2937"], ["Cyber Teal", "#10b981"]],
    top: {
      budget: [["Mock-neck breathable base layer", 599]],
      midrange: [["Articulated seam moisture-wicking crew", 1499]],
      premium: [["Merino-nylon technical base top", 3499]]
    },
    layer: {
      budget: [["Water-repellent hooded shell", 1399]],
      midrange: [["3-pocket DWR tactical hardshell", 3299]],
      premium: [["3-layer seam-sealed storm shell", 7999]]
    },
    bottom: {
      budget: [["Tapered multi-pocket cargos", 1099]],
      midrange: [["DWR stretch articulated cargos", 2399]],
      premium: [["Schoeller-style water-resistant cargos", 5499]]
    },
    shoes: {
      budget: [["Trail-grip lugged black sneakers", 1299]],
      midrange: [["Quick-lace waterproof trail runners", 3499]],
      premium: [["GORE-TEX technical trail sneakers", 9999]]
    },
    accessory: {
      budget: [["Fidlock-style webbing belt", 349]],
      midrange: [["Modular waterproof sling bag", 1499]],
      premium: [["X-Pac weatherproof messenger sling", 4299]]
    },
    tips: [
      "Ideal for Indian monsoon & night commutes — hydrophobic shells keep silhouette sharp in heavy rain.",
      "Taper at the ankle showcases technical footwear without mud drag."
    ]
  },
  "Indo-Western": {
    colors: { top: "#f5f5f4", layer: "#7c2d12", bottom: "#1c1917", shoes: "#451a03", acc: "#d97706" },
    palette: [["Raw Silk Ivory", "#f5f5f4"], ["Terracotta Rust", "#7c2d12"], ["Onyx", "#1c1917"], ["Antique Zari", "#d97706"]],
    top: {
      budget: [["Cotton-slub short kurta — ivory", 699]],
      midrange: [["Chanderi-blend asymmetric kurta", 1799]],
      premium: [["Handloom Tussar-silk kurta", 4299]]
    },
    layer: {
      budget: [["Textured Nehru / Bandi vest", 1199]],
      midrange: [["Embroidered Bandhgala / Bundi jacket", 2999]],
      premium: [["Raw-silk tailored Bandhgala jacket", 7999]]
    },
    bottom: {
      budget: [["Tailored ankle-length black cigarette pants", 899]],
      midrange: [["Pleated tapered Aligarhi trousers", 1899]],
      premium: [["Bespoke wool-silk jodhpuri trousers", 4499]]
    },
    shoes: {
      budget: [["Tan handcrafted-look Peshawari / Mojaris", 999]],
      midrange: [["Leatherhorsebit mule loafers", 2899]],
      premium: [["Hand-stitched leather Jodhpuri loafers", 6999]]
    },
    accessory: {
      budget: [["Silk pocket square + lapel pin", 299]],
      midrange: [["Antique brass brooch + dress watch", 1599]],
      premium: [["Jewelled heritagekalgi pin + automatic watch", 5499]]
    },
    tips: [
      "Cropped tapered trousers modernize traditional Bandi jackets far cleaner than bunched churidars.",
      "Keep embroidery focused on the jacket OR the footwear — never both."
    ]
  }
};

const BUDGET_CAPS = {
  budget: 5000,
  midrange: 15000,
  premium: 60000
};

/* ---------------- 3D Proportioned Mannequin Setup ---------------- */
const canvas = document.getElementById("mannequinCanvas");
let renderer = null;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
} catch {
  renderer = null;
}

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 50);
camera.position.set(0, 1.1, 4.1);

const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 0.95, 0);
controls.enablePan = false;
controls.enableDamping = true;
controls.minDistance = 2.6;
controls.maxDistance = 5.6;
controls.minPolarAngle = Math.PI * 0.25;
controls.maxPolarAngle = Math.PI * 0.56;

scene.add(new THREE.HemisphereLight(0xffffff, 0x1e1b4b, 0.95));
const keyLight = new THREE.DirectionalLight(0xfff1f2, 1.45);
keyLight.position.set(2.5, 4, 3);
scene.add(keyLight);
const rimLight = new THREE.DirectionalLight(0xff4d6d, 0.85);
rimLight.position.set(-3, 2.5, -2.5);
scene.add(rimLight);

// Pedestal
const pedestal = new THREE.Mesh(
  new THREE.CylinderGeometry(0.75, 0.85, 0.08, 40),
  new THREE.MeshStandardMaterial({ color: 0x181824, metalness: 0.5, roughness: 0.35 })
);
pedestal.position.y = 0.04;
scene.add(pedestal);

const ring = new THREE.Mesh(
  new THREE.TorusGeometry(0.76, 0.015, 12, 48),
  new THREE.MeshBasicMaterial({ color: 0xff4d6d })
);
ring.rotation.x = Math.PI / 2;
ring.position.y = 0.08;
scene.add(ring);

// Articulated Mannequin Group + Garment Meshes
const mannequin = new THREE.Group();
mannequin.position.y = 0.08;
scene.add(mannequin);

const mats = {
  skin: new THREE.MeshStandardMaterial({ color: 0xd4a373, roughness: 0.55 }),
  top: new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.72 }),
  layer: new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.62 }),
  bottom: new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.78 }),
  shoes: new THREE.MeshStandardMaterial({ color: 0xf5f5f4, roughness: 0.45 }),
  acc: new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.8, roughness: 0.2 })
};

const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.145, 24, 24), mats.skin);
headMesh.scale.set(0.88, 1.08, 0.92);
headMesh.position.y = 1.66;

const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.12, 16), mats.skin);
neckMesh.position.y = 1.5;

const torsoMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.175, 0.56, 24), mats.top);
torsoMesh.scale.set(1, 1, 0.66);
torsoMesh.position.y = 1.18;

// Outer Layer Jacket Shell (toggled by season/occasion)
const jacketMesh = new THREE.Mesh(
  new THREE.CylinderGeometry(0.242, 0.195, 0.58, 24, 1, true, -Math.PI * 0.82, Math.PI * 1.64),
  new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.62, side: THREE.DoubleSide })
);
jacketMesh.scale.set(1, 1, 0.7);
jacketMesh.position.y = 1.18;
jacketMesh.rotation.y = Math.PI;

const armGeo = new THREE.CylinderGeometry(0.062, 0.05, 0.54, 16);
const armL = new THREE.Mesh(armGeo, mats.layer);
armL.position.set(-0.29, 1.16, 0);
armL.rotation.z = 0.09;
const armR = new THREE.Mesh(armGeo, mats.layer);
armR.position.set(0.29, 1.16, 0);
armR.rotation.z = -0.09;

const handGeo = new THREE.SphereGeometry(0.052, 14, 14);
const handL = new THREE.Mesh(handGeo, mats.skin);
handL.position.set(-0.32, 0.86, 0);
const handR = new THREE.Mesh(handGeo, mats.skin);
handR.position.set(0.32, 0.86, 0);

const pelvisMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.178, 0.17, 0.16, 20), mats.bottom);
pelvisMesh.scale.set(1, 1, 0.68);
pelvisMesh.position.y = 0.83;

const legGeo = new THREE.CylinderGeometry(0.088, 0.068, 0.68, 18);
const legL = new THREE.Mesh(legGeo, mats.bottom);
legL.position.set(-0.1, 0.44, 0);
const legR = new THREE.Mesh(legGeo, mats.bottom);
legR.position.set(0.1, 0.44, 0);

const shoeGeo = new THREE.BoxGeometry(0.13, 0.09, 0.26);
const shoeL = new THREE.Mesh(shoeGeo, mats.shoes);
shoeL.position.set(-0.1, 0.055, 0.04);
const shoeR = new THREE.Mesh(shoeGeo, mats.shoes);
shoeR.position.set(0.1, 0.055, 0.04);

const chainMesh = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.012, 10, 28), mats.acc);
chainMesh.rotation.x = Math.PI * 0.42;
chainMesh.position.set(0, 1.43, 0.03);

mannequin.add(
  headMesh,
  neckMesh,
  torsoMesh,
  jacketMesh,
  armL,
  armR,
  handL,
  handR,
  pelvisMesh,
  legL,
  legR,
  shoeL,
  shoeR,
  chainMesh
);

function resize3D() {
  const rect = canvas.parentElement.getBoundingClientRect();
  camera.aspect = rect.width / Math.max(1, rect.height);
  camera.updateProjectionMatrix();
  if (renderer) renderer.setSize(rect.width, rect.height);
}
resize3D();
window.addEventListener("resize", resize3D);

function animate3D() {
  controls.update();
  mannequin.rotation.y += 0.0035;
  if (renderer) renderer.render(scene, camera);
  requestAnimationFrame(animate3D);
}
requestAnimationFrame(animate3D);

/* ---------------- Outfit Engine & Proportion Scaling ---------------- */
const lockedSlots = {
  top: false,
  layer: false,
  bottom: false,
  shoes: false,
  accessory: false
};
let currentSelection = {};
let variantOffset = 0;

function detectIndianSeason() {
  const m = new Date().getMonth() + 1;
  if (m >= 3 && m <= 6) return "summer";
  if (m >= 7 && m <= 9) return "monsoon";
  return "winter";
}

function formatINR(n) {
  return "₹" + Number(n).toLocaleString("en-IN");
}

function updateMannequinGeometry(heightCm, weightKg, styleKey, includeLayer, skinHex) {
  const hNorm = THREE.MathUtils.clamp((heightCm - 172) / 40, -0.3, 0.35);
  const bmi = weightKg / Math.pow(heightCm / 100, 2);
  const wNorm = THREE.MathUtils.clamp((bmi - 22) / 14, -0.22, 0.38);

  mannequin.scale.set(1 + wNorm * 0.42, 1 + hNorm * 0.22, 1 + wNorm * 0.38);
  const baggyFactor = ["Streetwear", "Techwear"].includes(styleKey) ? 1.18 : 1.0;
  legL.scale.set(baggyFactor, 1, baggyFactor);
  legR.scale.set(baggyFactor, 1, baggyFactor);

  const c = CATALOGUE[styleKey].colors;
  mats.skin.color.set(skinHex);
  mats.top.color.set(c.top);
  mats.layer.color.set(includeLayer ? c.layer : c.top);
  jacketMesh.material.color.set(c.layer);
  jacketMesh.visible = includeLayer;
  mats.bottom.color.set(c.bottom);
  mats.shoes.color.set(c.shoes);
  mats.acc.color.set(c.acc);

  let buildLabel = "Balanced Frame";
  if (bmi < 19.2) buildLabel = "Lean / Slender Frame";
  else if (bmi > 25.5) buildLabel = "Broad / Solid Frame";
  document.getElementById("proportionBadge").textContent =
    `${heightCm} cm · ${weightKg} kg · ${buildLabel}`;
}

function generateOutfit(reroll = false) {
  if (reroll) variantOffset++;

  const heightCm = Math.min(230, Math.max(120, Number(document.getElementById("height").value) || 176));
  const weightKg = Math.min(180, Math.max(35, Number(document.getElementById("weight").value) || 70));
  let requestedStyle = document.getElementById("style").value;
  const budgetTier = document.getElementById("budget").value;
  const occasion = document.getElementById("occasion").value;
  const seasonSetting = document.getElementById("season").value;
  const skinHex = document.getElementById("skinTone").value;

  const activeSeason = seasonSetting === "auto" ? detectIndianSeason() : seasonSetting;
  let effectiveStyle = requestedStyle;
  let overrideMsg = "";

  if (occasion === "Interview" && !["Formal", "Minimal", "Old Money"].includes(requestedStyle)) {
    effectiveStyle = "Formal";
    overrideMsg = `Occasion override: "${occasion}" upgraded from ${requestedStyle} to Sharp Formal for strong first impressions.`;
  } else if (occasion === "Gym" && requestedStyle !== "Gym") {
    effectiveStyle = "Gym";
    overrideMsg = `Occasion override: switched to Performance Gym gear for safe mobility and sweat management.`;
  } else if (occasion === "Festival" && requestedStyle === "Formal") {
    effectiveStyle = "Indo-Western";
    overrideMsg = `Festival upgrade: adapted Formal tailoring into Festive Indo-Western Bandhgala styling.`;
  }

  const noticeEl = document.getElementById("overrideNotice");
  if (overrideMsg) {
    noticeEl.textContent = overrideMsg;
    noticeEl.hidden = false;
  } else {
    noticeEl.hidden = true;
  }

  const entry = CATALOGUE[effectiveStyle];
  const includeLayer = activeSeason !== "summer" || ["Formal", "Indo-Western", "Techwear"].includes(effectiveStyle);

  const slotKeys = ["top", ...(includeLayer ? ["layer"] : []), "bottom", "shoes", "accessory"];
  let total = 0;

  slotKeys.forEach((slotKey, idx) => {
    if (lockedSlots[slotKey] && currentSelection[slotKey]) {
      total += currentSelection[slotKey][1];
      return;
    }
    const pool = entry[slotKey][budgetTier] || entry[slotKey].midrange;
    const pick = pool[(variantOffset + idx) % pool.length];
    currentSelection[slotKey] = pick;
    total += pick[1];
  });

  // Render slots
  const slotListEl = document.getElementById("slotList");
  slotListEl.innerHTML = "";
  const labels = {
    top: "Base Top",
    layer: "Outer Layer",
    bottom: "Bottoms",
    shoes: "Footwear",
    accessory: "Finishing Piece"
  };

  slotKeys.forEach((slotKey) => {
    const [name, price] = currentSelection[slotKey];
    const li = document.createElement("li");
    li.className = "slot-item";
    const isLocked = !!lockedSlots[slotKey];
    li.innerHTML = `
      <div>
        <div class="slot-role">${labels[slotKey]}</div>
        <div class="slot-name">${name}</div>
      </div>
      <div class="slot-price">${formatINR(price)}</div>
      <button type="button" class="lock-btn" aria-pressed="${isLocked}" title="Lock this item when rerolling">
        ${isLocked ? "🔒 Locked" : "🔓 Lock"}
      </button>
    `;
    li.querySelector(".lock-btn").addEventListener("click", () => {
      lockedSlots[slotKey] = !lockedSlots[slotKey];
      generateOutfit(false);
    });
    slotListEl.appendChild(li);
  });

  document.getElementById("lookTitle").textContent =
    `${effectiveStyle} · ${occasion} (${activeSeason[0].toUpperCase() + activeSeason.slice(1)})`;
  document.getElementById("totalPrice").textContent = formatINR(total);

  const cap = BUDGET_CAPS[budgetTier];
  const badge = document.getElementById("budgetBadge");
  badge.textContent = total <= cap ? `✓ Within ${budgetTier} tier` : `Slightly above ₹${cap.toLocaleString("en-IN")} cap (${includeLayer ? "includes outer layer" : "tier peak"})`;

  // Palette swatches
  const paletteEl = document.getElementById("paletteStrip");
  paletteEl.innerHTML = "";
  entry.palette.forEach(([label, hex]) => {
    const sw = document.createElement("span");
    sw.className = "swatch";
    sw.innerHTML = `<span class="swatch-dot" style="background:${hex}"></span><span>${label}</span>`;
    paletteEl.appendChild(sw);
  });

  // Fit & Season notes
  const bmi = weightKg / Math.pow(heightCm / 100, 2);
  const notes = [];
  if (heightCm < 168) {
    notes.push("Vertical elongation: keep low-contrast top/bottom transitions and zero trouser break to lengthen leg line.");
  } else if (heightCm > 184) {
    notes.push("Tall frame advantage: structured layering, cuffed hems, and contrast belts break up vertical torso length cleanly.");
  } else {
    notes.push("Proportional 168–184 cm frame: mid-rise trousers hitting the natural waist optimize a 1:1.6 upper-to-lower visual ratio.");
  }
  if (bmi < 19.5) {
    notes.push("Fabric weight tip: choose 240+ GSM cotton, textured knits, or structured overshirts to add clean shoulder presence.");
  } else if (bmi > 25.5) {
    notes.push("Drape tip: structured matte fabrics with straight-tapered cuts skim cleanly without clinging.");
  }
  if (activeSeason === "summer") {
    notes.push("Indian Summer adjustment: heavy outer jackets skipped (unless Formal) in favor of breathable cotton/linen weaves.");
  } else if (activeSeason === "monsoon") {
    notes.push("Monsoon adjustment: prioritize rubber/lugged soles, darker hems, and quick-dry outer shells.");
  }
  entry.tips.forEach((t) => notes.push(t));

  const fitNotesEl = document.getElementById("fitNotes");
  fitNotesEl.innerHTML = "";
  notes.forEach((n) => {
    const li = document.createElement("li");
    li.textContent = n;
    fitNotesEl.appendChild(li);
  });

  updateMannequinGeometry(heightCm, weightKg, effectiveStyle, includeLayer, skinHex);
}

/* ---------------- Lookbook Storage & Copy ---------------- */
function getLookbook() {
  try {
    return JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "[]");
  } catch {
    return [];
  }
}

function renderLookbook() {
  const list = getLookbook();
  const grid = document.getElementById("lookbookGrid");
  grid.innerHTML = "";
  if (!list.length) {
    grid.innerHTML = `<div class="saved-card" style="color:var(--muted)">No saved outfits yet — click "Save to Lookbook ★" to build your capsule wardrobe.</div>`;
    return;
  }
  list.forEach((item, idx) => {
    const card = document.createElement("div");
    card.className = "saved-card";
    card.innerHTML = `
      <h4>${item.title}</h4>
      <div style="color:var(--emerald);font-weight:700;margin-bottom:6px">${item.total}</div>
      <div style="color:var(--muted)">${item.items.join(" · ")}</div>
      <button type="button" class="lock-btn" style="margin-top:8px">Remove</button>
    `;
    card.querySelector("button").addEventListener("click", () => {
      const next = getLookbook().filter((_, i) => i !== idx);
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      renderLookbook();
    });
    grid.appendChild(card);
  });
}

document.getElementById("saveLookBtn").addEventListener("click", () => {
  const list = getLookbook();
  list.unshift({
    title: document.getElementById("lookTitle").textContent,
    total: document.getElementById("totalPrice").textContent,
    items: Object.values(currentSelection).map((v) => v[0])
  });
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, 12)));
  renderLookbook();
});

document.getElementById("clearLookbookBtn").addEventListener("click", () => {
  window.localStorage.removeItem(STORAGE_KEY);
  renderLookbook();
});

document.getElementById("copyLookBtn").addEventListener("click", (e) => {
  const lines = [
    document.getElementById("lookTitle").textContent,
    ...Object.values(currentSelection).map(([n, p]) => `- ${n} (${formatINR(p)})`),
    `Total: ${document.getElementById("totalPrice").textContent}`
  ].join("\n");
  if (navigator.clipboard) {
    navigator.clipboard.writeText(lines);
    e.currentTarget.textContent = "Copied ✓";
    setTimeout(() => {
      e.currentTarget.textContent = "Copy Look";
    }, 1500);
  }
});

document.getElementById("outfitForm").addEventListener("submit", (e) => {
  e.preventDefault();
  generateOutfit(false);
});
document.getElementById("shuffleBtn").addEventListener("click", () => generateOutfit(true));
["style", "budget", "occasion", "season", "skinTone"].forEach((id) => {
  document.getElementById(id).addEventListener("change", () => generateOutfit(false));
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

renderLookbook();
generateOutfit(false);
