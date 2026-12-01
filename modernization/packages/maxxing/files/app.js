/**
 * HEAVENLY — 3D AI Aesthetic & Facial Proportion Analyzer
 * 100% client-side biometric geometry:
 * - Lazy-loaded MediaPipe FaceMesh (468 3D landmarks)
 * - Live WebRTC Camera framing oval + Upload + Drag-and-drop + Clipboard Paste
 * - Interactive rotatable 3D Hologram Landmark Mesh Inspector + 2D Golden Calipers
 * - 7 Deterministic Proportion Metrics + Radar Chart + Local Progress History + PNG Export
 */
(function () {
  "use strict";

  var STORAGE_KEY = "heavenly.maxxing.history.v2";
  var reduceMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var METRIC_DEFS = [
    { key: "symmetry", label: "Bilateral Symmetry", weight: 0.2, note: "Midline alignment across eyes, nasal bridge & commissures" },
    { key: "jawline", label: "Jawline & Gonion Taper", weight: 0.16, note: "Bigonial-to-bizygomatic taper & lower-face definition" },
    { key: "eyes", label: "Canthal & Orbital Balance", weight: 0.16, note: "Interpupillary ratio (~0.46) & medial-to-lateral tilt" },
    { key: "thirds", label: "Classical Facial Thirds", weight: 0.14, note: "Forehead : midface : lower-third vertical harmony" },
    { key: "midface", label: "Midface Compactness", weight: 0.12, note: "Interpupillary distance vs. eye-to-philtrum height" },
    { key: "cheekbones", label: "Zygomatic Prominence", weight: 0.1, note: "Cheekbone width & 3D Z-projection relative to temple/jaw" },
    { key: "skin", label: "Skin Luminance Evenness*", weight: 0.12, note: "*Photo lighting & cheek texture homogeneity heuristic" }
  ];

  var TIP_LIBRARY = {
    symmetry: [
      { icon: "📷", title: "50mm+ Focal Distance", text: "Phone selfies under 30cm exaggerate nasal width by up to 25%. Hold the camera at arm's length (or 2x telephoto) straight at eye level." },
      { icon: "😴", title: "Postural & Sleep Balance", text: "Consistent single-side sleeping and unilateral jaw clenching create temporary soft-tissue asymmetry. Alternate sides and relax masseters." }
    ],
    jawline: [
      { icon: "💧", title: "Morning De-Bloat Protocol", text: "High evening sodium + dehydration mask gonial angles. Hydrate 2.5–3L daily, prioritize potassium-rich whole foods, and add 15m morning cardio." },
      { icon: "💈", title: "Taper & Neckline Architecture", text: "A clean submental beard line (1 finger above Adam's apple) and structured side-taper visually sharpen mandibular framing." }
    ],
    eyes: [
      { icon: "💡", title: "45° Catchlight Framing", text: "Overhead harsh lighting casts orbital hollows. Position soft diffused light slightly above eye level to balance eye-line tilt and sclera clarity." },
      { icon: "🌿", title: "Periorbital Recovery", text: "7.5+ hours of consistent sleep and cold-compress mornings reduce periorbital edema that pulls apparent canthal tilt downward." }
    ],
    thirds: [
      { icon: "✂️", title: "Hairline Volume Balancing", text: "Long upper third? Textured fringe or curtain layers shorten forehead height. Compact upper third? Swept-back volume elongates vertical harmony." },
      { icon: "📐", title: "Zero-Pitch Camera Level", text: "Tilting the chin up inflates the lower third; tilting down inflates the forehead. Keep the Frankfort horizontal plane level." }
    ],
    midface: [
      { icon: "🕶️", title: "Brow & Frame Geometry", text: "Well-groomed straight-horizontal brows and low-bridge eyewear visually compact vertical midface length." },
      { icon: "🧔", title: "Mustache / Stubble Ratio", text: "Subtle upper-lip stubble reduces apparent philtrum height and balances mid-to-lower facial proportions." }
    ],
    cheekbones: [
      { icon: "☀️", title: "Directional Key Lighting", text: "Key light 30° off-axis creates natural malar highlight and sub-zygomatic shadow definition without harsh contrast." },
      { icon: "🏋️", title: "Lean Body-Composition", text: "Healthy resistance training + sustainable caloric balance naturally reveals existing zygomatic structure." }
    ],
    skin: [
      { icon: "✨", title: "Core 3-Step Barrier Routine", text: "Gentle pH-balanced cleanser, ceramide moisturizer, and broad-spectrum SPF 50 every morning outperform 10-step fads." },
      { icon: "🎨", title: "Undertone Wardrobe Sync", text: "Wearing colors matched to your warm/cool skin undertone reduces apparent redness and uneven shadows in photos." }
    ]
  };

  function $(id) {
    return document.getElementById(id);
  }

  /* ---------------- Ambient Gold-Dust Particle Canvas ---------------- */
  var ambientCanvas = $("ambientCanvas");
  var ambCtx = ambientCanvas.getContext("2d");
  var motes = [];

  function resizeAmbient() {
    ambientCanvas.width = window.innerWidth;
    ambientCanvas.height = window.innerHeight;
  }
  resizeAmbient();
  window.addEventListener("resize", resizeAmbient);

  for (var m = 0; m < 55; m++) {
    motes.push({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: 0.6 + Math.random() * 1.8,
      vy: -0.15 - Math.random() * 0.25,
      a: 0.15 + Math.random() * 0.45
    });
  }

  function tickAmbient() {
    ambCtx.clearRect(0, 0, ambientCanvas.width, ambientCanvas.height);
    for (var i = 0; i < motes.length; i++) {
      var p = motes[i];
      if (!reduceMotion) {
        p.y += p.vy;
        if (p.y < -4) {
          p.y = ambientCanvas.height + 4;
          p.x = Math.random() * ambientCanvas.width;
        }
      }
      ambCtx.fillStyle = "rgba(212,175,55," + p.a + ")";
      ambCtx.beginPath();
      ambCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ambCtx.fill();
    }
    if (!reduceMotion) requestAnimationFrame(tickAmbient);
  }
  tickAmbient();

  /* ---------------- Build Initial Metric Rows ---------------- */
  var metricsListEl = $("metricsList");
  METRIC_DEFS.forEach(function (def) {
    var item = document.createElement("div");
    item.className = "metric-item";
    item.innerHTML =
      '<div class="metric-top">' +
      '<span class="metric-name">' + def.label + "</span>" +
      '<span class="metric-val" id="val-' + def.key + '">—</span>' +
      "</div>" +
      '<div class="metric-bar"><div class="metric-fill" id="fill-' + def.key + '"></div></div>' +
      '<div class="metric-sub">' + def.note + "</div>";
    metricsListEl.appendChild(item);
  });

  /* ---------------- State ---------------- */
  var state = {
    viewMode: "2d", // "2d" | "3d"
    showThirds: true,
    showMidline: true,
    showLandmarks: true,
    sourceImage: null,
    landmarks: null,
    scores: null,
    isDemo: false,
    cameraStream: null,
    faceMeshInstance: null,
    meshYaw: 0.28,
    meshPitch: -0.08,
    dragging3d: false,
    lastPtr: { x: 0, y: 0 }
  };

  function setStatus(msg, tone) {
    var el = $("statusLine");
    el.textContent = msg;
    el.className = "status-line" + (tone ? " " + tone : "");
  }

  /* ---------------- Canonical 468-Point Synthetic 3D Face Generator (Demo Mode) ---------------- */
  function buildCanonicalDemoLandmarks() {
    var pts = [];
    // Generate a clean, anatomically proportioned 468-landmark ellipsoid mask
    for (var i = 0; i < 468; i++) {
      var u = (i % 26) / 25; // [0..1] horizontal
      var v = Math.floor(i / 26) / 17; // [0..1] vertical
      var theta = (u - 0.5) * Math.PI * 0.85;
      var phi = (v - 0.5) * Math.PI * 0.88;
      var rx = 0.21 * Math.cos(phi);
      var ry = 0.28;
      var x = 0.5 + Math.sin(theta) * rx;
      var y = 0.5 + Math.sin(phi) * ry;
      var z = -Math.cos(theta) * Math.cos(phi) * 0.14;
      pts.push({ x: x, y: y, z: z });
    }
    // Pin key anatomical indices used by calculateScores & contours
    var keyPins = {
      10: [0.5, 0.22, -0.08],   // Trichion / forehead top
      9: [0.5, 0.36, -0.11],    // Glabella / brow
      1: [0.501, 0.52, -0.17],  // Pronasale / nose tip
      2: [0.5, 0.55, -0.13],    // Subnasale
      152: [0.5, 0.78, -0.09],  // Menton / chin bottom
      234: [0.29, 0.48, -0.01], // Left zygoma outer
      454: [0.71, 0.48, -0.01], // Right zygoma outer
      58: [0.34, 0.67, -0.04],  // Left gonion (jaw angle)
      288: [0.66, 0.67, -0.04], // Right gonion
      33: [0.37, 0.42, -0.1],   // Left outer eye corner
      133: [0.44, 0.425, -0.1], // Left inner eye corner
      362: [0.56, 0.425, -0.1], // Right inner eye corner
      263: [0.63, 0.42, -0.1],  // Right outer eye corner
      61: [0.43, 0.65, -0.12],  // Left mouth corner
      291: [0.57, 0.65, -0.12], // Right mouth corner
      50: [0.37, 0.54, -0.11],  // Left malar cheek
      280: [0.63, 0.54, -0.11]  // Right malar cheek
    };
    Object.keys(keyPins).forEach(function (k) {
      var p = keyPins[k];
      pts[Number(k)] = { x: p[0], y: p[1], z: p[2] };
    });
    return pts;
  }

  /* ---------------- Deterministic 7-Axis Biometric Scoring ---------------- */
  function clampScore(v) {
    return Math.round(Math.min(9.9, Math.max(2.5, v)) * 10) / 10;
  }

  function dist2(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  function sampleCheekSkin(lm, faceWidth, canvasEl) {
    if (!state.sourceImage) return 8.3;
    var g = canvasEl.getContext("2d");
    var w = canvasEl.width;
    var h = canvasEl.height;
    var r = Math.max(4, Math.round(faceWidth * w * 0.055));

    function statsAt(idx) {
      var cx = Math.round(lm[idx].x * w);
      var cy = Math.round(lm[idx].y * h);
      var x0 = Math.max(0, cx - r);
      var y0 = Math.max(0, cy - r);
      var x1 = Math.min(w, cx + r);
      var y1 = Math.min(h, cy + r);
      if (x1 <= x0 || y1 <= y0) return { mean: 128, std: 16 };
      var data = g.getImageData(x0, y0, x1 - x0, y1 - y0).data;
      var n = 0;
      var sum = 0;
      var sum2 = 0;
      for (var i = 0; i < data.length; i += 16) {
        var lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        sum += lum;
        sum2 += lum * lum;
        n++;
      }
      var mean = sum / Math.max(1, n);
      return { mean: mean, std: Math.sqrt(Math.max(0, sum2 / Math.max(1, n) - mean * mean)) };
    }

    var L = statsAt(50);
    var R = statsAt(280);
    var tex = (L.std + R.std) / 2;
    var diff = Math.abs(L.mean - R.mean);
    return 9.8 - tex * 0.17 - diff * 0.09;
  }

  function computeSevenScores(lm, canvasEl) {
    var W = Math.max(0.001, dist2(lm[234], lm[454]));
    var H = Math.max(0.001, dist2(lm[10], lm[152]));
    var midX = (lm[234].x + lm[454].x) / 2;

    // 1. Bilateral Symmetry (midline independent of framing)
    var noseDev = Math.abs(lm[1].x - midX) / W;
    var eyeBal = Math.abs(Math.abs(lm[33].x - midX) - Math.abs(lm[263].x - midX)) / W;
    var jawBal = Math.abs(Math.abs(lm[58].x - midX) - Math.abs(lm[288].x - midX)) / W;
    var mouthDev = Math.abs((lm[61].x + lm[291].x) / 2 - midX) / W;
    var symmetry = clampScore(9.9 - (noseDev * 24 + eyeBal * 20 + jawBal * 16 + mouthDev * 16));

    // 2. Jawline & Gonion Taper (ideal bigonial/bizygomatic ~0.76–0.82, fWHR ~1.35)
    var bigonialRatio = dist2(lm[58], lm[288]) / W;
    var hwRatio = H / W;
    var jawline = clampScore(9.5 - Math.abs(bigonialRatio - 0.78) * 14 - Math.abs(hwRatio - 1.34) * 5.5);

    // 3. Canthal & Orbital Alignment
    var eyeLineTilt = Math.abs(lm[33].y - lm[263].y) / W;
    var leftCanthal = (lm[133].y - lm[33].y) / Math.max(0.001, dist2(lm[33], lm[133]));
    var rightCanthal = (lm[362].y - lm[263].y) / Math.max(0.001, dist2(lm[263], lm[362]));
    var avgCanthal = (leftCanthal + rightCanthal) / 2;
    var ipdRatio = (dist2(lm[33], lm[133]) * 0.5 + dist2(lm[133], lm[263]) * 0.5) / W;
    var eyes = clampScore(9.4 - eyeLineTilt * 55 + Math.min(0.6, avgCanthal * 3.2) - Math.abs(ipdRatio - 0.45) * 14);

    // 4. Classical Facial Thirds (10 -> 9 -> 2 -> 152)
    var t1 = Math.abs(lm[9].y - lm[10].y);
    var t2 = Math.abs(lm[2].y - lm[9].y);
    var t3 = Math.abs(lm[152].y - lm[2].y);
    var totalT = Math.max(0.001, t1 + t2 + t3);
    var thirdsDev =
      Math.abs(t1 / totalT - 1 / 3) +
      Math.abs(t2 / totalT - 1 / 3) +
      Math.abs(t3 / totalT - 1 / 3);
    var thirds = clampScore(9.8 - thirdsDev * 17);

    // 5. Midface Compactness (IPD vs eye-to-mouth height, ideal ~0.98–1.05)
    var eyeCenterY = (lm[33].y + lm[263].y) / 2;
    var mouthCenterY = (lm[61].y + lm[291].y) / 2;
    var pupilDist = dist2(
      { x: (lm[33].x + lm[133].x) / 2, y: lm[33].y },
      { x: (lm[362].x + lm[263].x) / 2, y: lm[263].y }
    );
    var midRatio = pupilDist / Math.max(0.001, Math.abs(mouthCenterY - eyeCenterY));
    var midface = clampScore(9.6 - Math.abs(midRatio - 1.0) * 11.5);

    // 6. Cheekbone (Zygomatic) Prominence using 3D Z-depth + taper
    var malarZ = ((lm[50].z || 0) + (lm[280].z || 0)) / 2;
    var jawZ = ((lm[58].z || 0) + (lm[288].z || 0)) / 2;
    var zLift = Math.max(0, jawZ - malarZ);
    var cheekbones = clampScore(7.6 + zLift * 22 + (1 - Math.abs(bigonialRatio - 0.77)) * 1.1);

    // 7. Lighting-calibrated Skin Evenness
    var skin = clampScore(sampleCheekSkin(lm, W, canvasEl));

    var overall = 0;
    var result = {
      symmetry: symmetry,
      jawline: jawline,
      eyes: eyes,
      thirds: thirds,
      midface: midface,
      cheekbones: cheekbones,
      skin: skin
    };
    METRIC_DEFS.forEach(function (d) {
      overall += result[d.key] * d.weight;
    });
    result.overall = Math.round(overall * 10) / 10;
    return result;
  }

  /* ---------------- 2D Annotated Caliper Renderer ---------------- */
  var previewCanvas = $("previewCanvas");
  var pCtx = previewCanvas.getContext("2d");

  var FACE_OVAL = [
    10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377,
    152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109, 10
  ];

  function render2DAnnotated() {
    if (!state.landmarks) return;
    var lm = state.landmarks;
    var W = previewCanvas.width;
    var H = previewCanvas.height;
    pCtx.clearRect(0, 0, W, H);

    if (state.sourceImage) {
      pCtx.drawImage(state.sourceImage, 0, 0, W, H);
      pCtx.fillStyle = "rgba(8, 8, 14, 0.22)";
      pCtx.fillRect(0, 0, W, H);
    } else {
      // Demo portrait backdrop
      var grad = pCtx.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, W * 0.65);
      grad.addColorStop(0, "#1c1a27");
      grad.addColorStop(1, "#07070c");
      pCtx.fillStyle = grad;
      pCtx.fillRect(0, 0, W, H);
    }

    // Face contour
    pCtx.strokeStyle = "rgba(212, 175, 55, 0.72)";
    pCtx.lineWidth = Math.max(1.4, W * 0.0025);
    pCtx.beginPath();
    FACE_OVAL.forEach(function (idx, i) {
      if (!lm[idx]) return;
      var x = lm[idx].x * W;
      var y = lm[idx].y * H;
      if (i === 0) pCtx.moveTo(x, y);
      else pCtx.lineTo(x, y);
    });
    pCtx.stroke();

    // True Midline
    if (state.showMidline) {
      var midX = ((lm[234].x + lm[454].x) / 2) * W;
      pCtx.save();
      pCtx.setLineDash([6, 5]);
      pCtx.strokeStyle = "rgba(52, 211, 153, 0.85)";
      pCtx.lineWidth = 1.5;
      pCtx.beginPath();
      pCtx.moveTo(midX, lm[10].y * H - 18);
      pCtx.lineTo(midX, lm[152].y * H + 18);
      pCtx.stroke();
      pCtx.restore();
    }

    // Facial Thirds Calipers
    if (state.showThirds) {
      var leftX = lm[234].x * W - 22;
      var rightX = lm[454].x * W + 22;
      [10, 9, 2, 152].forEach(function (idx) {
        var y = lm[idx].y * H;
        pCtx.strokeStyle = "rgba(245, 230, 196, 0.55)";
        pCtx.lineWidth = 1;
        pCtx.beginPath();
        pCtx.moveTo(leftX, y);
        pCtx.lineTo(rightX, y);
        pCtx.stroke();
      });
    }

    // 468 Landmarks
    if (state.showLandmarks) {
      pCtx.fillStyle = "rgba(245, 230, 196, 0.85)";
      var dotR = Math.max(1.2, W * 0.0022);
      for (var i = 0; i < lm.length; i++) {
        pCtx.beginPath();
        pCtx.arc(lm[i].x * W, lm[i].y * H, dotR, 0, Math.PI * 2);
        pCtx.fill();
      }
    }
  }

  /* ---------------- Interactive 3D Hologram Landmark Mesh Renderer ---------------- */
  var mesh3dCanvas = $("mesh3dCanvas");
  var m3Ctx = mesh3dCanvas.getContext("2d");

  function render3DMesh() {
    if (state.viewMode !== "3d" || !state.landmarks) return;
    var rect = mesh3dCanvas.parentElement.getBoundingClientRect();
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    if (mesh3dCanvas.width !== Math.floor(rect.width * dpr)) {
      mesh3dCanvas.width = Math.floor(rect.width * dpr);
      mesh3dCanvas.height = Math.floor(rect.height * dpr);
    }
    m3Ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var W = rect.width;
    var H = rect.height;
    m3Ctx.clearRect(0, 0, W, H);

    var lm = state.landmarks;
    var cx = (lm[234].x + lm[454].x) / 2;
    var cy = (lm[10].y + lm[152].y) / 2;
    var scale = Math.min(W, H) * 1.45;

    var cosY = Math.cos(state.meshYaw);
    var sinY = Math.sin(state.meshYaw);
    var cosP = Math.cos(state.meshPitch);
    var sinP = Math.sin(state.meshPitch);

    function project3D(pt) {
      var x = pt.x - cx;
      var y = pt.y - cy;
      var z = (pt.z || 0) * 1.35;
      // Yaw rotation
      var rx = x * cosY - z * sinY;
      var rz = x * sinY + z * cosY;
      // Pitch rotation
      var ry = y * cosP - rz * sinP;
      var rz2 = y * sinP + rz * cosP;
      var persp = 1.6 / (1.6 + rz2);
      return {
        x: W / 2 + rx * scale * persp,
        y: H / 2 + ry * scale * persp,
        z: rz2
      };
    }

    var projected = lm.map(project3D);

    // Draw holographic k-nearest / contour wireframe connections
    m3Ctx.strokeStyle = "rgba(212, 175, 55, 0.34)";
    m3Ctx.lineWidth = 1;
    m3Ctx.beginPath();
    for (var i = 0; i < FACE_OVAL.length - 1; i++) {
      var a = projected[FACE_OVAL[i]];
      var b = projected[FACE_OVAL[i + 1]];
      if (a && b) {
        m3Ctx.moveTo(a.x, a.y);
        m3Ctx.lineTo(b.x, b.y);
      }
    }
    // Cross-structural symmetry & caliper beams
    var STRUCT_LINKS = [
      [234, 1], [454, 1], [10, 1], [1, 152], [33, 133], [133, 1], [362, 1], [362, 263],
      [58, 152], [288, 152], [234, 58], [454, 288], [50, 1], [280, 1], [61, 291], [9, 1]
    ];
    STRUCT_LINKS.forEach(function (pair) {
      var p1 = projected[pair[0]];
      var p2 = projected[pair[1]];
      if (p1 && p2) {
        m3Ctx.moveTo(p1.x, p1.y);
        m3Ctx.lineTo(p2.x, p2.y);
      }
    });
    m3Ctx.stroke();

    // Draw 3D depth-shaded golden landmark nodes
    for (var j = 0; j < projected.length; j++) {
      var pt = projected[j];
      var depthAlpha = Math.max(0.22, Math.min(0.98, 0.65 - pt.z * 2.2));
      m3Ctx.fillStyle = "rgba(245, 230, 196, " + depthAlpha.toFixed(2) + ")";
      m3Ctx.beginPath();
      m3Ctx.arc(pt.x, pt.y, pt.z < -0.05 ? 2.2 : 1.4, 0, Math.PI * 2);
      m3Ctx.fill();
    }
  }

  mesh3dCanvas.addEventListener("pointerdown", function (e) {
    state.dragging3d = true;
    state.lastPtr = { x: e.clientX, y: e.clientY };
    mesh3dCanvas.setPointerCapture(e.pointerId);
  });
  mesh3dCanvas.addEventListener("pointermove", function (e) {
    if (!state.dragging3d) return;
    var dx = e.clientX - state.lastPtr.x;
    var dy = e.clientY - state.lastPtr.y;
    state.lastPtr = { x: e.clientX, y: e.clientY };
    state.meshYaw = Math.max(-1.25, Math.min(1.25, state.meshYaw + dx * 0.008));
    state.meshPitch = Math.max(-0.8, Math.min(0.8, state.meshPitch + dy * 0.008));
    render3DMesh();
  });
  mesh3dCanvas.addEventListener("pointerup", function () {
    state.dragging3d = false;
  });
  mesh3dCanvas.addEventListener("dblclick", function () {
    state.meshYaw = 0;
    state.meshPitch = 0;
    render3DMesh();
  });

  /* ---------------- 7-Axis Radar Polygon Chart ---------------- */
  var radarCanvas = $("radarCanvas");
  var rCtx = radarCanvas.getContext("2d");

  function drawRadar(scores) {
    var W = radarCanvas.width;
    var H = radarCanvas.height;
    rCtx.clearRect(0, 0, W, H);
    var cx = W / 2;
    var cy = H / 2 + 4;
    var R = 68;
    var N = METRIC_DEFS.length;

    // Concentric rings
    [0.33, 0.66, 1].forEach(function (lvl) {
      rCtx.strokeStyle = "rgba(255,255,255,0.1)";
      rCtx.beginPath();
      for (var i = 0; i <= N; i++) {
        var ang = -Math.PI / 2 + ((i % N) / N) * Math.PI * 2;
        var x = cx + Math.cos(ang) * R * lvl;
        var y = cy + Math.sin(ang) * R * lvl;
        if (i === 0) rCtx.moveTo(x, y);
        else rCtx.lineTo(x, y);
      }
      rCtx.stroke();
    });

    // Labels
    var shortLabels = ["SYM", "JAW", "EYE", "1/3", "MID", "ZYG", "SKN"];
    rCtx.fillStyle = "rgba(248,247,243,0.65)";
    rCtx.font = "600 10px Inter, sans-serif";
    rCtx.textAlign = "center";
    for (var k = 0; k < N; k++) {
      var a = -Math.PI / 2 + (k / N) * Math.PI * 2;
      rCtx.fillText(shortLabels[k], cx + Math.cos(a) * (R + 16), cy + Math.sin(a) * (R + 16) + 3);
    }

    if (!scores) return;

    // Filled polygon
    rCtx.fillStyle = "rgba(212, 175, 55, 0.24)";
    rCtx.strokeStyle = "#d4af37";
    rCtx.lineWidth = 2;
    rCtx.beginPath();
    METRIC_DEFS.forEach(function (def, i) {
      var val = (scores[def.key] || 5) / 10;
      var ang = -Math.PI / 2 + (i / N) * Math.PI * 2;
      var x = cx + Math.cos(ang) * R * val;
      var y = cy + Math.sin(ang) * R * val;
      if (i === 0) rCtx.moveTo(x, y);
      else rCtx.lineTo(x, y);
    });
    rCtx.closePath();
    rCtx.fill();
    rCtx.stroke();
  }
  drawRadar(null);

  /* ---------------- Display & Persist Results ---------------- */
  function tierForScore(s) {
    if (s >= 8.8) return "Divine Harmony";
    if (s >= 8.0) return "High Classical Balance";
    if (s >= 7.2) return "Strong Proportion Base";
    return "Developing Framing";
  }

  function presentResults(scores, isDemo) {
    state.scores = scores;
    state.isDemo = !!isDemo;

    $("uploadPrompt").hidden = true;
    $("cameraWrap").hidden = true;
    $("scanControls").hidden = false;
    syncViewportVisibility();

    $("overallValue").textContent = scores.overall.toFixed(1);
    var circumference = 390;
    $("dialFg").style.strokeDashoffset = String(circumference - (scores.overall / 10) * circumference);
    $("tierBadge").textContent = (isDemo ? "Demo · " : "") + tierForScore(scores.overall);

    METRIC_DEFS.forEach(function (def) {
      var v = scores[def.key];
      $("val-" + def.key).textContent = v.toFixed(1);
      $("fill-" + def.key).style.width = v * 10 + "%";
    });

    drawRadar(scores);
    renderProtocols(scores);
    if (!isDemo) saveHistoryEntry(scores);
  }

  function renderProtocols(scores) {
    var sorted = METRIC_DEFS.slice().sort(function (a, b) {
      return scores[a.key] - scores[b.key];
    });
    var chosen = (TIP_LIBRARY[sorted[0].key] || []).concat(TIP_LIBRARY[sorted[1].key] || []);
    var grid = $("tipsGrid");
    grid.innerHTML = "";
    chosen.forEach(function (tip) {
      var card = document.createElement("div");
      card.className = "tip-card";
      card.innerHTML =
        "<span>" + tip.icon + "</span>" +
        "<h4>" + tip.title + "</h4>" +
        "<p>" + tip.text + "</p>";
      grid.appendChild(card);
    });
  }

  /* ---------------- Local Progress Log ---------------- */
  function loadHistory() {
    try {
      return JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "[]");
    } catch {
      return [];
    }
  }

  function saveHistoryEntry(scores) {
    var list = loadHistory();
    list.unshift({
      ts: new Date().toISOString(),
      overall: scores.overall,
      symmetry: scores.symmetry,
      jawline: scores.jawline
    });
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, 8)));
    renderHistory();
  }

  function renderHistory() {
    var list = loadHistory();
    var container = $("historyList");
    container.innerHTML = "";
    if (!list.length) {
      container.innerHTML =
        '<div class="history-row"><span style="color:var(--faint)">No saved scans yet — real photo scans appear here locally.</span></div>';
      return;
    }
    list.forEach(function (entry) {
      var d = new Date(entry.ts);
      var row = document.createElement("div");
      row.className = "history-row";
      row.innerHTML =
        "<span>" + d.toLocaleDateString() + " · Sym " + entry.symmetry.toFixed(1) + " · Jaw " + entry.jawline.toFixed(1) + "</span>" +
        '<strong style="color:var(--gold-hi)">' + entry.overall.toFixed(1) + " / 10</strong>";
      container.appendChild(row);
    });
  }
  renderHistory();

  $("clearHistoryBtn").addEventListener("click", function () {
    window.localStorage.removeItem(STORAGE_KEY);
    renderHistory();
  });

  /* ---------------- Lazy MediaPipe FaceMesh Loader ---------------- */
  function loadScript(url) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = url;
      s.crossOrigin = "anonymous";
      s.onload = resolve;
      s.onerror = function () {
        reject(new Error("Failed to load MediaPipe script"));
      };
      document.head.appendChild(s);
    });
  }

  function ensureFaceMesh() {
    if (state.faceMeshInstance) return Promise.resolve(state.faceMeshInstance);
    setStatus("Loading 468-landmark MediaPipe 3D model…");
    var ready = window.FaceMesh
      ? Promise.resolve()
      : loadScript("https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh@0.4/face_mesh.js");

    return ready.then(function () {
      var fm = new window.FaceMesh({
        locateFile: function (file) {
          return "https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh@0.4/" + file;
        }
      });
      fm.setOptions({
        maxNumFaces: 1,
        refineLandmarks: true,
        minDetectionConfidence: 0.5,
        minTrackingConfidence: 0.5
      });
      state.faceMeshInstance = fm;
      return fm;
    });
  }

  function analyzeImageElement(img) {
    state.sourceImage = img;
    var maxDim = 920;
    var scale = Math.min(1, maxDim / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
    previewCanvas.width = Math.round((img.naturalWidth || img.width) * scale);
    previewCanvas.height = Math.round((img.naturalHeight || img.height) * scale);
    pCtx.drawImage(img, 0, 0, previewCanvas.width, previewCanvas.height);

    ensureFaceMesh()
      .then(function (fm) {
        return new Promise(function (resolve) {
          fm.onResults(function (res) {
            resolve(res);
          });
          fm.send({ image: img });
        });
      })
      .then(function (res) {
        if (!res.multiFaceLandmarks || !res.multiFaceLandmarks.length) {
          setStatus(
            "No clear frontal face detected. Ensure good front lighting and unobstructed eyes/jaw, or try 3D Demo Mesh.",
            "warn"
          );
          return;
        }
        state.landmarks = res.multiFaceLandmarks[0];
        // Draw raw image cleanly before skin sampling
        pCtx.drawImage(img, 0, 0, previewCanvas.width, previewCanvas.height);
        var scores = computeSevenScores(state.landmarks, previewCanvas);
        render2DAnnotated();
        render3DMesh();
        presentResults(scores, false);
        setStatus("468 3D landmarks locked — switch between 2D Calipers and 3D Hologram Mesh anytime.");
      })
      .catch(function () {
        setStatus("Offline or CDN blocked — click '3D Demo Mesh' to test the full 3D analyzer offline.", "err");
      });
  }

  /* ---------------- File Upload, Drag/Drop, Paste & Live WebRTC Camera ---------------- */
  function handleImageFile(file) {
    if (!file || !file.type.startsWith("image/")) return;
    var reader = new FileReader();
    reader.onload = function (ev) {
      var img = new Image();
      img.onload = function () {
        analyzeImageElement(img);
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  $("choosePhotoBtn").addEventListener("click", function () {
    $("fileInput").click();
  });
  $("fileInput").addEventListener("change", function (e) {
    if (e.target.files && e.target.files[0]) handleImageFile(e.target.files[0]);
  });

  var dropZone = $("dropZone");
  dropZone.addEventListener("dragover", function (e) {
    e.preventDefault();
    dropZone.classList.add("dragover");
  });
  dropZone.addEventListener("dragleave", function () {
    dropZone.classList.remove("dragover");
  });
  dropZone.addEventListener("drop", function (e) {
    e.preventDefault();
    dropZone.classList.remove("dragover");
    if (e.dataTransfer.files && e.dataTransfer.files[0]) handleImageFile(e.dataTransfer.files[0]);
  });
  window.addEventListener("paste", function (e) {
    var items = (e.clipboardData && e.clipboardData.items) || [];
    for (var i = 0; i < items.length; i++) {
      if (items[i].type.indexOf("image") !== -1) {
        handleImageFile(items[i].getAsFile());
        break;
      }
    }
  });

  // Live Camera
  function stopCamera() {
    if (state.cameraStream) {
      state.cameraStream.getTracks().forEach(function (t) {
        t.stop();
      });
      state.cameraStream = null;
    }
    $("cameraWrap").hidden = true;
  }

  $("openCameraBtn").addEventListener("click", function () {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setStatus("Camera API unavailable in this browser context — upload a photo instead.", "warn");
      return;
    }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 960 } } })
      .then(function (stream) {
        state.cameraStream = stream;
        var video = $("cameraVideo");
        video.srcObject = stream;
        $("uploadPrompt").hidden = true;
        $("cameraWrap").hidden = false;
        setStatus("Align your face inside the golden oval at eye level, then click Capture Frame.");
      })
      .catch(function () {
        setStatus("Camera permission declined — select or paste a photo instead.", "warn");
      });
  });

  $("closeCameraBtn").addEventListener("click", function () {
    stopCamera();
    if (!state.landmarks) $("uploadPrompt").hidden = false;
  });

  $("snapPhotoBtn").addEventListener("click", function () {
    var video = $("cameraVideo");
    if (!video.videoWidth) return;
    var temp = document.createElement("canvas");
    temp.width = video.videoWidth;
    temp.height = video.videoHeight;
    var tg = temp.getContext("2d");
    tg.translate(temp.width, 0);
    tg.scale(-1, 1);
    tg.drawImage(video, 0, 0);
    stopCamera();

    var img = new Image();
    img.onload = function () {
      analyzeImageElement(img);
    };
    img.src = temp.toDataURL("image/jpeg", 0.94);
  });

  /* ---------------- 3D Demo Mesh Button ---------------- */
  $("demoScanBtn").addEventListener("click", function () {
    stopCamera();
    state.sourceImage = null;
    previewCanvas.width = 640;
    previewCanvas.height = 720;
    state.landmarks = buildCanonicalDemoLandmarks();
    var scores = computeSevenScores(state.landmarks, previewCanvas);
    state.viewMode = "3d";
    $("mode2dBtn").setAttribute("aria-selected", "false");
    $("mode3dBtn").setAttribute("aria-selected", "true");
    presentResults(scores, true);
    render2DAnnotated();
    render3DMesh();
    setStatus("Canonical 3D Demo Mesh active — drag to rotate the 468-point hologram or switch to 2D Calipers.", "warn");
  });

  /* ---------------- Mode & Overlay Toggles ---------------- */
  function syncViewportVisibility() {
    if (!state.landmarks) return;
    previewCanvas.hidden = state.viewMode !== "2d";
    $("mesh3dWrap").hidden = state.viewMode !== "3d";
    if (state.viewMode === "3d") render3DMesh();
    else render2DAnnotated();
  }

  $("mode2dBtn").addEventListener("click", function () {
    state.viewMode = "2d";
    $("mode2dBtn").setAttribute("aria-selected", "true");
    $("mode3dBtn").setAttribute("aria-selected", "false");
    syncViewportVisibility();
  });

  $("mode3dBtn").addEventListener("click", function () {
    state.viewMode = "3d";
    $("mode3dBtn").setAttribute("aria-selected", "true");
    $("mode2dBtn").setAttribute("aria-selected", "false");
    syncViewportVisibility();
  });

  [
    ["toggleThirdsBtn", "showThirds"],
    ["toggleMidlineBtn", "showMidline"],
    ["toggleLandmarksBtn", "showLandmarks"]
  ].forEach(function (pair) {
    $(pair[0]).addEventListener("click", function () {
      state[pair[1]] = !state[pair[1]];
      $(pair[0]).setAttribute("aria-pressed", String(state[pair[1]]));
      render2DAnnotated();
    });
  });

  $("rescanBtn").addEventListener("click", function () {
    stopCamera();
    state.landmarks = null;
    state.sourceImage = null;
    previewCanvas.hidden = true;
    $("mesh3dWrap").hidden = true;
    $("scanControls").hidden = true;
    $("uploadPrompt").hidden = false;
    setStatus("Ready for a new photo or live camera scan.");
  });

  /* ---------------- High-Res 1080x1350 PNG Dossier Export ---------------- */
  $("downloadCardBtn").addEventListener("click", function () {
    if (!state.scores) return;
    var c = document.createElement("canvas");
    c.width = 1080;
    c.height = 1350;
    var g = c.getContext("2d");

    g.fillStyle = "#08080d";
    g.fillRect(0, 0, 1080, 1350);
    var rad = g.createRadialGradient(540, 360, 40, 540, 360, 560);
    rad.addColorStop(0, "rgba(212,175,55,0.22)");
    rad.addColorStop(1, "rgba(212,175,55,0)");
    g.fillStyle = rad;
    g.fillRect(0, 0, 1080, 1350);

    g.strokeStyle = "rgba(212,175,55,0.45)";
    g.lineWidth = 2;
    g.strokeRect(48, 48, 984, 1254);

    g.textAlign = "center";
    g.fillStyle = "#f5e6c4";
    g.font = "700 58px Georgia, serif";
    g.fillText("H E A V E N L Y", 540, 145);
    g.fillStyle = "#d4af37";
    g.font = "500 22px Arial, sans-serif";
    g.fillText(
      "468-LANDMARK 3D HARMONY DOSSIER" + (state.isDemo ? " · DEMO MESH" : ""),
      540,
      192
    );

    g.beginPath();
    g.arc(540, 375, 130, 0, Math.PI * 2);
    g.strokeStyle = "#d4af37";
    g.lineWidth = 4;
    g.stroke();

    g.fillStyle = "#f5e6c4";
    g.font = "700 108px Georgia, serif";
    g.fillText(state.scores.overall.toFixed(1), 540, 408);
    g.fillStyle = "rgba(255,255,255,0.6)";
    g.font = "20px Arial, sans-serif";
    g.fillText(tierForScore(state.scores.overall).toUpperCase(), 540, 456);

    METRIC_DEFS.forEach(function (def, i) {
      var y = 590 + i * 88;
      var val = state.scores[def.key];
      g.textAlign = "left";
      g.fillStyle = "#f8f7f3";
      g.font = "500 26px Arial, sans-serif";
      g.fillText(def.label, 130, y);
      g.textAlign = "right";
      g.fillStyle = "#f5e6c4";
      g.font = "700 28px Georgia, serif";
      g.fillText(val.toFixed(1), 950, y);

      g.fillStyle = "rgba(255,255,255,0.1)";
      g.fillRect(130, y + 16, 820, 8);
      g.fillStyle = "#d4af37";
      g.fillRect(130, y + 16, (820 * val) / 10, 8);
    });

    g.textAlign = "center";
    g.fillStyle = "rgba(255,255,255,0.45)";
    g.font = "18px Arial, sans-serif";
    g.fillText("100% On-Device Geometric Analysis · kbugga230209-png.github.io/maxxing", 540, 1255);

    var a = document.createElement("a");
    a.href = c.toDataURL("image/png");
    a.download = "heavenly-3d-harmony-card.png";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  });

  /* ---------------- Cross-Universe Links ---------------- */
  var REPOS = {
    heavenly: "Heaven",
    "heavenly-site": "Heavenly-site",
    thatminecraft: "Heavenly-",
    maxxing: "maxxing",
    aioutfit: "AiOutfit",
    legagme: "LegaGMe"
  };
  var inHub =
    window.location.pathname.indexOf("/modernization/packages/") > -1 &&
    window.location.pathname.indexOf("/files/") > -1;
  document.querySelectorAll("[data-xlink]").forEach(function (a) {
    var k = a.getAttribute("data-xlink");
    if (k === "hub") {
      a.href = inHub ? "../../../../hub/index.html" : "https://kbugga230209-png.github.io/API/";
    } else if (REPOS[k]) {
      a.href = inHub
        ? "../../" + REPOS[k] + "/files/index.html"
        : "https://kbugga230209-png.github.io/" + REPOS[k] + "/";
    }
  });
})();
