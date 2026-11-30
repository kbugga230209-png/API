/**
 * AI Outfit Finder visual: the catalogue's shape — six styles by three ₹ budget tiers,
 * five slots per cell. Roughly ninety items where the original had four hardcoded strings.
 */
const STYLES = ["Streetwear", "Minimal", "Formal", "Gym", "Old Money", "Party"];
const TIERS = ["under ₹5,000", "₹5,000–15,000", "₹12,000+"];
const CELL_W = 108;
const CELL_H = 26;
const GAP_X = 14;
const GAP_Y = 14;
const LEFT = 96;
const TOP = 40;

const CAPTION = ["6 STYLES × 3 BUDGET TIERS × 5 SLOTS ≈ 90 ITEMS", "OCCASION OVERRIDE: INTERVIEW → FORMAL (AMBER CELL)"];
// Mono at 9.5px is ~5.7px per character; make sure the caption never clips.
const GRID_W = LEFT + TIERS.length * (CELL_W + GAP_X) - GAP_X + 16;
const W = Math.max(GRID_W, ...CAPTION.map((line) => line.length * 5.75 + 8));
const H = TOP + STYLES.length * (CELL_H + GAP_Y) - GAP_Y + 56;

export function CatalogueGrid({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label="Grid of six outfit styles by three budget tiers, with the Formal tier highlighted"
    >
      {TIERS.map((tier, c) => (
        <text
          key={`th${c}`}
          x={LEFT + c * (CELL_W + GAP_X)}
          y={TOP - 12}
          fill="var(--text-3)"
          fontSize={9.5}
          fontFamily="var(--font-mono)"
          letterSpacing="0.06em"
        >
          {tier}
        </text>
      ))}

      {STYLES.map((style, r) => {
        const y = TOP + r * (CELL_H + GAP_Y);
        const highlight = style === "Formal";
        return (
          <g key={style}>
            <text
              x={0}
              y={y + CELL_H / 2 + 3.5}
              fill={highlight ? "var(--accent-2)" : "var(--text-2)"}
              fontSize={10}
              fontFamily="var(--font-mono)"
              letterSpacing="0.04em"
            >
              {style.toUpperCase()}
            </text>
            {TIERS.map((_, c) => {
              const x = LEFT + c * (CELL_W + GAP_X);
              const isPick = highlight && c === 1;
              return (
                <g key={c}>
                  <rect
                    x={x}
                    y={y}
                    width={CELL_W}
                    height={CELL_H}
                    fill={isPick ? "var(--accent-2)" : "var(--accent)"}
                    fillOpacity={isPick ? 0.85 : 0.16 + c * 0.12}
                    stroke={isPick ? "var(--accent-2)" : "var(--border-strong)"}
                    strokeWidth={0.8}
                  />
                  {/* five slots per cell */}
                  {[0, 1, 2, 3, 4].map((s) => (
                    <rect
                      key={s}
                      x={x + 8 + s * 18}
                      y={y + 8}
                      width={12}
                      height={10}
                      fill={isPick ? "var(--bg)" : "var(--accent)"}
                      fillOpacity={isPick ? 0.55 : 0.35 + c * 0.1}
                    />
                  ))}
                </g>
              );
            })}
          </g>
        );
      })}

      <line x1={0} y1={H - 36} x2={W} y2={H - 36} stroke="var(--border)" />
      {CAPTION.map((line, i) => (
        <text key={line} x={0} y={H - 22 + i * 13} fill="var(--text-3)" fontSize={9.5} fontFamily="var(--font-mono)" letterSpacing="0.06em">
          {line}
        </text>
      ))}
    </svg>
  );
}
