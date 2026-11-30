import { repo } from "./github";

export type ProjectStatus = "active" | "completed";

export interface ProjectLink {
  label: string;
  href: string;
  kind: "repo" | "live" | "pr";
}

export interface FeatureGroup {
  title: string;
  items: string[];
}

export type VisualKind = "arch" | "voxel" | "mesh" | "catalogue";

export interface FeaturedProject {
  id: string;
  index: string;
  name: string;
  repoName: string;
  tagline: string;
  status: ProjectStatus;
  statusLabel: string;
  period: string;
  role: string;
  stack: string[];
  visual: VisualKind;
  visualCaption: string;
  purpose: string;
  problem: string;
  featureGroups: FeatureGroup[];
  contributions: string;
  links: ProjectLink[];
}

export interface SmallProject {
  name: string;
  repoName: string;
  kind: string;
  summary: string;
  links: ProjectLink[];
}

const deadshift = repo("API");
const thatMinecraft = repo("Heavenly-");
const analyzer = repo("maxxing");
const outfit = repo("AiOutfit");

export const featured: FeaturedProject[] = [
  {
    id: "deadshift",
    index: "01",
    name: "DEADSHIFT",
    repoName: "API",
    tagline:
      "Cooperative procedural survival horror for Roblox — architected from the network protocol up, before a single gameplay script existed.",
    status: "active",
    statusLabel: "Active · Milestone 2 in review",
    period: "Nov 2026 — present",
    role: "Sole developer — design, architecture, implementation",
    stack: ["Luau (strict)", "Rojo", "Selene", "StyLua", "luau-lsp", "Roblox"],
    visual: "arch",
    visualCaption:
      "State ownership in Milestone 2: one writer per slice, read-only everywhere else, server-private telemetry never replicated.",
    purpose:
      "1–6 players pilot an armoured RV down a cursed 100-mile highway, scavenging fuel, scrap and valuables by day, surviving escalating night threats, and extracting at mile 45, 75 — or pushing to 100 for the boss.",
    problem:
      "Procedural co-op survival lives or dies on trust: every client must see the same world, and no client may decide anything that matters. DEADSHIFT treats that as an architecture problem before it is a content problem.",
    featureGroups: [
      {
        title: "Milestone 1 — merged (PR #2, PR #3)",
        items: [
          "Strict Luau domain model: run manifest, rig slots, POIs, enemies, events, contracts and telemetry as exported types",
          "Network protocol: versioned handshake, 10 client-to-server and 10 server-to-client channels, per-channel rate limits",
          "Runtime schema validators that reject NaN, Inf, oversized strings and wrong types before any state is touched",
          "Three baseline documents: Game Design Document, Technical Architecture Specification, World Asset Contract v1.0 (16 canonical tags, 8 collision groups)",
        ],
      },
      {
        title: "Milestone 2 — delivered, open for review (PR #4)",
        items: [
          "Authoritative RunContext with an explicit lifecycle and nine state slices, each with exactly one writer",
          "Copy-on-write slice transactions with invariant checks and rollback; deep-frozen, immutable run manifest",
          "Deterministic generation: bit32-only Mulberry32 and SplitMix32, derived event, contract and threat sub-streams",
          "Manifest validation before world generation — difficulty budgets, tag compatibility, guaranteed fuel POIs",
          "Revisioned replication: monotonic snapshots and deltas, stale-delta rejection and gap resync on the client",
          "Nine test suites over lifecycle, ownership, determinism and replication, run in the Luau VM",
        ],
      },
      {
        title: "Designed, not yet built — Milestones 3 to 8",
        items: [
          "RigController vehicle physics with fuel and hull systems; server-validated universal welding",
          "Highway chunk streaming (1,000-stud miles), day/night state machine, extraction zones",
          "Roadwalker AI and a bounded threat director with mandatory relief windows",
          "Lobby, reserved servers, ProfileStore persistence, then content and monetization",
        ],
      },
    ],
    contributions:
      "Everything on the repository: the design and architecture documents, the type system, the protocol and validators, the Milestone 1 foundation and the Milestone 2 implementation. Verified with Selene, StyLua and luau-lsp strict analysis at every step.",
    links: [
      { label: "Repository", href: deadshift.url, kind: "repo" },
      { label: "PR #2", href: "https://github.com/kbugga230209-png/API/pull/2", kind: "pr" },
      { label: "PR #3", href: "https://github.com/kbugga230209-png/API/pull/3", kind: "pr" },
      { label: "PR #4", href: "https://github.com/kbugga230209-png/API/pull/4", kind: "pr" },
    ],
  },
  {
    id: "thatminecraft",
    index: "02",
    name: "ThatMinecraft",
    repoName: "Heavenly-",
    tagline:
      "An isometric voxel overworld lobby for the crew — procedural terrain, a day/night cycle, player profiles and a leaderboard, rendered on a 2D canvas with no libraries.",
    status: "completed",
    statusLabel: "Completed · live",
    period: "Mar 2026 built · Nov 2026 renderer rebuilt",
    role: "Sole developer — renderer, world generation, UI, performance and accessibility work",
    stack: ["HTML", "CSS", "JavaScript", "Canvas 2D"],
    visual: "voxel",
    visualCaption: "The same technique the renderer uses: a seeded height map projected isometrically, cubes drawn back to front.",
    purpose:
      "A home for a Minecraft crew: a world that generates from a seed, seven player profiles with inventories and roles, and the realm leaderboard — all in one self-contained page.",
    problem:
      "The first version drew every one of roughly 12,000 cube faces on every animation frame, sixty times a second, even when nothing moved. On a laptop that is a fan; on a phone it is a battery.",
    featureGroups: [
      {
        title: "Key features",
        items: [
          "Seeded procedural terrain (seed 9337) — the same world on every load",
          "Offscreen pre-render per quantised light level; each frame is a single drawImage plus a camera lerp",
          "Occlusion culling of fully buried cubes; sky writes throttled to about 10 fps; DOM updates only when the camera moves",
          "Two-minute day/night cycle, torch lighting, seven crew profiles with roles, weapons and inventory slots",
          "Profile dialog with focus management and Escape to close; aria-pressed slots; keyboard navigation throughout",
          "Mobile layout with a scaled world and bottom-sheet profile; a static daylight scene under prefers-reduced-motion",
        ],
      },
    ],
    contributions:
      "The renderer, the world generator, the interface and the November performance rewrite that took the frame cost from ~12,000 polygon fills to one blit without changing the seed, palette or terrain.",
    links: [
      { label: "Repository", href: thatMinecraft.url, kind: "repo" },
      ...(thatMinecraft.pagesUrl ? [{ label: "Live site", href: thatMinecraft.pagesUrl, kind: "live" as const }] : []),
    ],
  },
  {
    id: "heavenly-analyzer",
    index: "03",
    name: "Heavenly Analyzer",
    repoName: "maxxing",
    tagline:
      "An on-device facial-geometry scan built on MediaPipe Face Mesh — deterministic, private, and honest about what it measures.",
    status: "completed",
    statusLabel: "Completed · live",
    period: "Mar 2026 built · Nov 2026 measurement rebuilt",
    role: "Sole developer — measurement model, UI, performance and honesty pass",
    stack: ["HTML", "CSS", "JavaScript", "MediaPipe Face Mesh"],
    visual: "mesh",
    visualCaption: "468 landmarks reduce to a few ratios. Symmetry is measured against the true face midline, not the image centre.",
    purpose:
      "Upload a photo and get a proportion read-out — symmetry, jawline, eyes and a lighting-dependent skin texture heuristic — with tips keyed to the two weakest metrics.",
    problem:
      "The original erased the photo as results rendered, measured symmetry against the centre of the image, and mixed Math.random() into every score. An analyzer that cannot analyze twice is a random number generator with a user interface.",
    featureGroups: [
      {
        title: "Key features",
        items: [
          "Landmark math against the jaw-derived face midline — framing-independent; same photo, same score, every time",
          "Honest no-face state with retry guidance; simulation only behind an explicit, labelled demo button",
          "Model lazy-loaded on first upload with a timeout and graceful failure; 600 KB of Three.js replaced by a 2 KB canvas particle field",
          "Rescan without reloading, paste-to-upload, PNG score-card download, privacy badge — photos never leave the browser",
          "Reduced-motion support and keyboard-accessible controls",
        ],
      },
    ],
    contributions:
      "The measurement model and its deterministic rewrite, the scanning pipeline, the score card, and the removal of every random number from the results.",
    links: [
      { label: "Repository", href: analyzer.url, kind: "repo" },
      ...(analyzer.pagesUrl ? [{ label: "Live site", href: analyzer.pagesUrl, kind: "live" as const }] : []),
    ],
  },
  {
    id: "ai-outfit-finder",
    index: "04",
    name: "AI Outfit Finder",
    repoName: "AiOutfit",
    tagline:
      "A client-side rule engine that turns height, weight, style, budget, occasion and season into a complete look with Indian-market prices.",
    status: "completed",
    statusLabel: "Completed · live",
    period: "Mar 2026 built · Nov 2026 engine rebuilt",
    role: "Sole developer — catalogue, rule engine, interface",
    stack: ["HTML", "CSS", "JavaScript"],
    visual: "catalogue",
    visualCaption: "The catalogue as a grid: six styles by three budget tiers, five slots each — about ninety items replacing four hardcoded strings.",
    purpose:
      "Recommend a full outfit — five slots, a palette, fit notes and styling tips — with rough ₹ price estimates, without an account, a backend or a tracking script.",
    problem:
      "The backend was four empty files, the interface read height, weight and budget and then ignored them, and the 'AI' was four if-branches returning the same hoodie to everyone.",
    featureGroups: [
      {
        title: "Key features",
        items: [
          "About ninety catalogue items across six styles (Streetwear, Minimal, Formal, Gym, Old Money, Party), three ₹ budget tiers and five slots",
          "Height and weight drive fit notes; the budget selects a tier and the estimated total is checked against it",
          "Occasion overrides (an interview switches Gym wear to Formal and says why) and season detection that controls layering and fabrics",
          "Shuffle variants, copy-the-outfit, input validation and aria-live results",
        ],
      },
    ],
    contributions:
      "The catalogue, the rule engine and the interface — rebuilt so that every input the form collects actually changes the answer.",
    links: [
      { label: "Repository", href: outfit.url, kind: "repo" },
      ...(outfit.pagesUrl ? [{ label: "Live site", href: outfit.pagesUrl, kind: "live" as const }] : []),
    ],
  },
];

const dossier = repo("Heavenly-site");
const heaven = repo("Heaven");
const legagme = repo("LegaGMe");

export const moreWork: SmallProject[] = [
  {
    name: "Heavenly Dossier",
    repoName: "Heavenly-site",
    kind: "One-page site",
    summary:
      "A minimal dossier — pressure, control, fluid adaptation — with staggered IntersectionObserver reveals, a copy-Discord button and content that stays visible without JavaScript.",
    links: [
      { label: "Repository", href: dossier.url, kind: "repo" },
      ...(dossier.pagesUrl ? [{ label: "Live site", href: dossier.pagesUrl, kind: "live" as const }] : []),
    ],
  },
  {
    name: "Heavenly",
    repoName: "Heaven",
    kind: "Persona page",
    summary:
      "The persona page for IGN LigmaFire — status, render distance, loadout and log. Began life as an extensionless file that GitHub Pages could not serve; now a real page with fonts that load and a working share card.",
    links: [
      { label: "Repository", href: heaven.url, kind: "repo" },
      ...(heaven.pagesUrl ? [{ label: "Live site", href: heaven.pagesUrl, kind: "live" as const }] : []),
    ],
  },
  {
    name: "LegaGMe — The Legacy Board",
    repoName: "LegaGMe",
    kind: "Tracker",
    summary:
      "A persistent achievement tracker for the crew, seeded from the realm leaderboard: categories, filters, progress, a legacy score, and JSON export/import over localStorage.",
    links: [
      { label: "Repository", href: legagme.url, kind: "repo" },
      ...(legagme.pagesUrl ? [{ label: "Live site", href: legagme.pagesUrl, kind: "live" as const }] : []),
    ],
  },
];
