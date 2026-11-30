/**
 * ThatMinecraft visual: the renderer's own technique in miniature.
 * A deterministic 9×9 height map projected isometrically, cubes painted back to front.
 * Not a screenshot — an illustration of the projection the project uses.
 */
const N = 9;
const TW = 32; // tile width
const TH = 16; // tile height
const BH = 16; // block height

function heightAt(x: number, y: number): number {
  const dx = x - 4;
  const dy = y - 4;
  const dist = Math.sqrt(dx * dx + dy * dy);
  const noise = ((x * 5 + y * 3) % 3) - 1;
  return Math.max(1, Math.round(4.2 - dist * 0.6 + noise * 0.5));
}

interface Cube {
  x: number;
  y: number;
  z: number;
  h: number;
  top: string;
  left: string;
  right: string;
}

const CUBES: Cube[] = [];
let peak: { x: number; y: number; h: number } = { x: 4, y: 4, h: 0 };
for (let y = 0; y < N; y++) {
  for (let x = 0; x < N; x++) {
    const h = heightAt(x, y);
    if (h > peak.h) peak = { x, y, h };
    for (let z = 0; z < h; z++) {
      CUBES.push({ x, y, z, h, top: "var(--accent)", left: "var(--accent)", right: "var(--accent)" });
    }
  }
}

function project(x: number, y: number, z: number) {
  return { cx: (x - y) * (TW / 2), cy: (x + y) * (TH / 2) - z * BH };
}

function points(cx: number, cy: number) {
  const top = `${cx},${cy - TH / 2} ${cx + TW / 2},${cy} ${cx},${cy + TH / 2} ${cx - TW / 2},${cy}`;
  const left = `${cx - TW / 2},${cy} ${cx},${cy + TH / 2} ${cx},${cy + TH / 2 + BH} ${cx - TW / 2},${cy + BH}`;
  const right = `${cx + TW / 2},${cy} ${cx},${cy + TH / 2} ${cx},${cy + TH / 2 + BH} ${cx + TW / 2},${cy + BH}`;
  return { top, left, right };
}

// Bounding box so the viewBox hugs the scene exactly.
const PAD = 6;
let minX = Infinity;
let minY = Infinity;
let maxX = -Infinity;
let maxY = -Infinity;
for (const c of CUBES) {
  const { cx, cy } = project(c.x, c.y, c.z);
  minX = Math.min(minX, cx - TW / 2);
  maxX = Math.max(maxX, cx + TW / 2);
  minY = Math.min(minY, cy - TH / 2);
  maxY = Math.max(maxY, cy + TH / 2 + BH);
}
const VB = `${minX - PAD} ${minY - PAD} ${maxX - minX + PAD * 2} ${maxY - minY + PAD * 2}`;

export function VoxelScene({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox={VB} role="img" aria-label="Isometric voxel terrain drawn as cubes with shaded faces">
      {CUBES.map((c, i) => {
        const { cx, cy } = project(c.x, c.y, c.z);
        const p = points(cx, cy);
        const isPeak = c.z === c.h - 1 && c.x === peak.x && c.y === peak.y;
        return (
          <g key={i} stroke="var(--bg-2)" strokeWidth={0.8} strokeLinejoin="round">
            <polygon points={p.left} fill="var(--accent)" fillOpacity={0.42} />
            <polygon points={p.right} fill="var(--accent)" fillOpacity={0.22} />
            <polygon points={p.top} fill={isPeak ? "var(--accent-2)" : "var(--accent)"} fillOpacity={isPeak ? 0.95 : 0.78} />
          </g>
        );
      })}
    </svg>
  );
}
