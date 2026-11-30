/**
 * DEADSHIFT visual: the Milestone 2 state-ownership model as a vertical flow.
 * Clients hold only a read-only replica; the ReplicationService validates, sanitises and versions
 * everything that crosses the wire; RunContext owns nine slices with one writer each — and two of
 * them never leave the server. Laid out top-to-bottom so it stays legible at body-column width.
 */
const MONO = "var(--font-mono)";

const SLICES: { name: string; private?: boolean }[] = [
  { name: "Manifest" },
  { name: "Progress" },
  { name: "Weather" },
  { name: "Rig" },
  { name: "Telemetry", private: true },
  { name: "RunFlags", private: true },
  { name: "ActiveEvent" },
  { name: "ActiveContract" },
  { name: "Squad" },
];

function Frame({ x, y, w, h, title }: { x: number; y: number; w: number; h: number; title: string }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill="var(--bg-3)" stroke="var(--border-strong)" strokeWidth={1} />
      <text x={x} y={y - 8} fill="var(--text-2)" fontSize={9} fontFamily={MONO} letterSpacing="1.2">
        {title}
      </text>
    </g>
  );
}

function Lines({ x, y, items, step = 15, fill = "var(--text-2)" }: { x: number; y: number; items: string[]; step?: number; fill?: string }) {
  return (
    <g>
      {items.map((t, i) => (
        <text key={t} x={x} y={y + i * step} fill={fill} fontSize={9} fontFamily={MONO}>
          {t}
        </text>
      ))}
    </g>
  );
}

/** Vertical arrow between two frames with a label beside it. */
function Flow({ x, y1, y2, label, anchor = "start" }: { x: number; y1: number; y2: number; label: string; anchor?: "start" | "end" }) {
  const down = y2 > y1;
  const head = down
    ? `${x},${y2} ${x - 3.5},${y2 - 7} ${x + 3.5},${y2 - 7}`
    : `${x},${y2} ${x - 3.5},${y2 + 7} ${x + 3.5},${y2 + 7}`;
  const tx = anchor === "start" ? x + 14 : x - 14;
  // Both arrows start at y1 (the frame they leave): downward labels sit just below the top frame,
  // upward labels just above the bottom frame, so opposing labels never share a row.
  const ty = down ? y1 + 18 : y1 - 22;
  return (
    <g>
      <line x1={x} y1={y1} x2={x} y2={y2 + (down ? -7 : 7)} stroke="var(--accent)" strokeOpacity={0.85} strokeWidth={1} />
      <polygon points={head} fill="var(--accent)" fillOpacity={0.9} />
      <text x={tx} y={ty} fill="var(--text-2)" fontSize={9} fontFamily={MONO} textAnchor={anchor}>
        {label}
      </text>
    </g>
  );
}

export function ArchDiagram({ className }: { className?: string }) {
  const cellW = 60;
  const cellH = 24;
  const gap = 4;
  const gx = 236;
  const gy = 366;

  return (
    <svg
      className={className}
      viewBox="0 0 440 508"
      role="img"
      aria-label="Diagram: clients hold a read-only replica, the replication service validates, sanitises and versions everything that crosses the wire, and the server-only RunContext owns nine state slices, two of which are never replicated"
    >
      {/* Clients */}
      <Frame x={16} y={28} w={408} h={80} title="CLIENTS · 1–6 PLAYERS PER RUN SERVER" />
      <text x={28} y={50} fill="var(--text)" fontSize={9.5} fontFamily={MONO} fontWeight={500}>
        ReplicationClient
      </text>
      <Lines x={28} y={68} items={["read-only snapshot · revision-gated", "stale delta → dropped · gap → resync"]} />
      <Lines x={250} y={68} items={["never holds telemetry", "or run flags"]} fill="var(--text-3)" />

      {/* Requests up, deltas down */}
      <Flow x={110} y1={108} y2={172} label="C2S_* requests → validated" />
      <Flow x={330} y1={172} y2={108} label="S2C_* snapshot, then deltas" anchor="end" />

      {/* Replication service */}
      <Frame x={16} y={172} w={408} h={116} title="REPLICATION SERVICE · SERVER" />
      <text x={28} y={194} fill="var(--text)" fontSize={9.5} fontFamily={MONO} fontWeight={500}>
        Protocol v2 · handshake + version bounds
      </text>
      <Lines
        x={28}
        y={212}
        items={[
          "1 · structural validation (Schemas.luau): NaN, Inf, size, type",
          "2 · per-player token-bucket rate limit per channel",
          "3 · sanitise · strip server-private keys recursively",
          "4 · snapshot on join, then monotonic revisioned deltas",
          "Rig 10 Hz · Progress 2 Hz · ActionRejected on failure",
        ]}
      />

      {/* Writes go down through slice owners; reads come back up. */}
      <Flow x={110} y1={288} y2={352} label="validated request → slice owner" />
      <Flow x={330} y1={352} y2={288} label="read-only, deep-frozen getters" anchor="end" />

      {/* RunContext */}
      <Frame x={16} y={352} w={408} h={112} title="RUNCONTEXT · SERVER-ONLY" />
      <text x={28} y={374} fill="var(--text)" fontSize={9.5} fontFamily={MONO} fontWeight={500}>
        9 state slices · 1 writer each
      </text>
      <Lines x={28} y={392} items={["copy-on-write transactions", "invariants · rollback on error", "manifest deep-frozen"]} step={14} />
      <rect x={28} y={436} width={7} height={7} fill="var(--accent-2)" />
      <text x={42} y={442.5} fill="var(--text-2)" fontSize={9} fontFamily={MONO}>
        never replicated
      </text>

      {SLICES.map((s, i) => {
        const col = i % 3;
        const row = Math.floor(i / 3);
        const x = gx + col * (cellW + gap);
        const y = gy + row * (cellH + gap);
        return (
          <g key={s.name}>
            <rect
              x={x}
              y={y}
              width={cellW}
              height={cellH}
              fill={s.private ? "var(--accent-2)" : "var(--accent)"}
              fillOpacity={s.private ? 0.14 : 0.1}
              stroke={s.private ? "var(--accent-2)" : "var(--border-strong)"}
              strokeOpacity={s.private ? 0.9 : 1}
            />
            <text
              x={x + cellW / 2}
              y={y + cellH / 2 + 3}
              fill={s.private ? "var(--accent-2)" : "var(--text)"}
              fontSize={7}
              fontFamily={MONO}
              textAnchor="middle"
            >
              {s.name}
            </text>
          </g>
        );
      })}

      {/* The rule that matters most */}
      <rect x={16} y={484} width={7} height={7} fill="var(--accent-2)" />
      <text x={30} y={490.5} fill="var(--text-2)" fontSize={9} fontFamily={MONO}>
        Telemetry · RunFlags stay on the server — clients get diegetic cues, not numbers
      </text>
    </svg>
  );
}
