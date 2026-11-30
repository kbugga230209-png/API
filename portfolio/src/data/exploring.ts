export interface ExploringItem {
  title: string;
  body: string;
  where: string;
  state: "building now" | "next on the roadmap";
}

/** Only things demonstrably in progress: the open Milestone 2 pull request and the November renderer work. */
export const exploring: ExploringItem[] = [
  {
    title: "Deterministic procedural generation",
    body: "bit32-only Mulberry32 and SplitMix32, with derived sub-streams for events, contracts and threats, so an identical seed reproduces an identical run — for weekly expeditions and for debugging.",
    where: "DEADSHIFT · Milestone 2",
    state: "building now",
  },
  {
    title: "State ownership and replication",
    body: "One writer per state slice, copy-on-write transactions with rollback, monotonic revisions and gap resync between the server and its clients.",
    where: "DEADSHIFT · Milestone 2",
    state: "building now",
  },
  {
    title: "Typed network protocols",
    body: "A versioned handshake and runtime schema validation as the first line of defence against malformed or hostile payloads — before rate limits, before domain checks, before any mutation.",
    where: "DEADSHIFT · Milestones 1–2",
    state: "building now",
  },
  {
    title: "Frame budgets on the canvas",
    body: "Pre-rendering, culling and throttled DOM writes to keep a full isometric scene at 60 fps on a phone, with a static fallback when motion is reduced.",
    where: "ThatMinecraft",
    state: "building now",
  },
  {
    title: "Vehicle physics and validated welding",
    body: "A drivable Rig with fuel and hull systems, and server-validated welding of scavenged objects — reach, clearance and weight checked on the server, never the client.",
    where: "DEADSHIFT · Milestones 3–4",
    state: "next on the roadmap",
  },
];
