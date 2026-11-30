/**
 * Heavenly Analyzer visual: a sparse face-landmark constellation with the symmetry axis the
 * measurement model actually uses — the jaw-derived midline, not the image centre.
 */
type Pt = [number, number];

const CX = 100;
const CY = 98;

function ellipse(cx: number, cy: number, rx: number, ry: number, n: number, start = -Math.PI / 2): Pt[] {
  return Array.from({ length: n }, (_, i) => {
    const a = start + (i / n) * Math.PI * 2;
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
  });
}

// Face contour: an ellipse that narrows towards the chin (lower half pulled inward).
const CONTOUR: Pt[] = Array.from({ length: 24 }, (_, i) => {
  const a = -Math.PI / 2 + (i / 24) * Math.PI * 2;
  const s = Math.sin(a);
  const taper = s > 0 ? 1 - 0.28 * s : 1;
  return [CX + 46 * taper * Math.cos(a), CY + 60 * s];
});

const LEFT_EYE = ellipse(79, 93, 11, 4.6, 8);
const RIGHT_EYE = ellipse(121, 93, 11, 4.6, 8);
const LEFT_BROW: Pt[] = [
  [66, 82],
  [74, 78],
  [82, 77],
  [90, 80],
];
const RIGHT_BROW: Pt[] = [
  [110, 80],
  [118, 77],
  [126, 78],
  [134, 82],
];
const NOSE: Pt[] = [
  [100, 86],
  [100, 98],
  [100, 109],
  [94, 115],
  [106, 115],
];
const NOSE_WINGS: Pt[] = [
  [96, 104],
  [104, 104],
];
const LIPS_OUTER = ellipse(100, 131, 17, 6.5, 12);
const LIPS_INNER = ellipse(100, 131, 11, 2.4, 8);

const CHAINS: Pt[][] = [
  CONTOUR,
  LEFT_EYE,
  RIGHT_EYE,
  LEFT_BROW,
  RIGHT_BROW,
  [NOSE[0], NOSE[1], NOSE[2], NOSE[3], NOSE[2], NOSE[4], NOSE[2]],
  LIPS_OUTER,
  LIPS_INNER,
];

// A few cross-links so it reads as a mesh rather than an outline.
// Contour indices: 0 = top of forehead, 6 = right temple, 12 = chin, 18 = left temple.
const LINKS: [Pt, Pt][] = [
  [CONTOUR[16], NOSE_WINGS[0]],
  [CONTOUR[20], NOSE_WINGS[0]],
  [CONTOUR[4], NOSE_WINGS[1]],
  [CONTOUR[8], NOSE_WINGS[1]],
  [LEFT_EYE[0], LEFT_BROW[0]],
  [LEFT_EYE[4], LEFT_BROW[3]],
  [RIGHT_EYE[0], RIGHT_BROW[0]],
  [RIGHT_EYE[4], RIGHT_BROW[3]],
  [NOSE[1], NOSE_WINGS[0]],
  [NOSE[1], NOSE_WINGS[1]],
  [NOSE[2], LIPS_OUTER[9]],
  [LIPS_OUTER[3], CONTOUR[10]],
  [LIPS_OUTER[9], CONTOUR[14]],
];

const DOTS: Pt[] = [...CONTOUR, ...LEFT_EYE, ...RIGHT_EYE, ...LEFT_BROW, ...RIGHT_BROW, ...NOSE, ...NOSE_WINGS, ...LIPS_OUTER, ...LIPS_INNER];

export function LandmarkMesh({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 200 190"
      role="img"
      aria-label="Face outline drawn as connected landmark dots, with a dashed vertical symmetry axis through the nose"
    >
      {/* True face midline: the reference the symmetry metric is computed against */}
      <line x1={CX} y1={22} x2={CX} y2={172} stroke="var(--accent-2)" strokeOpacity={0.75} strokeWidth={1} strokeDasharray="3 4" />
      <text x={CX + 6} y={30} fill="var(--accent-2)" fontSize={7.5} fontFamily="var(--font-mono)" letterSpacing="0.08em">
        MIDLINE
      </text>

      {LINKS.map(([a, b], i) => (
        <line key={`l${i}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="var(--accent)" strokeOpacity={0.3} strokeWidth={0.8} />
      ))}
      {CHAINS.map((chain, i) => {
        const closed = chain === CONTOUR || chain === LEFT_EYE || chain === RIGHT_EYE || chain === LIPS_OUTER || chain === LIPS_INNER;
        const d = chain.map(([x, y], j) => `${j === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ") + (closed ? " Z" : "");
        return <path key={`c${i}`} d={d} fill="none" stroke="var(--accent)" strokeOpacity={0.55} strokeWidth={0.9} />;
      })}
      {DOTS.map(([x, y], i) => (
        <circle key={`d${i}`} cx={x} cy={y} r={1.7} fill="var(--accent)" />
      ))}
    </svg>
  );
}
