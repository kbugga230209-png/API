export interface ArsenalItem {
  name: string;
  evidence: string;
}

export interface ArsenalGroup {
  id: string;
  title: string;
  note?: string;
  items: ArsenalItem[];
}

/** Every entry is backed by a repository on the account (or by this site itself, where stated). */
export const arsenal: ArsenalGroup[] = [
  {
    id: "languages",
    title: "Programming languages",
    items: [
      { name: "Luau", evidence: "DEADSHIFT — strict-typed domain models, validators and services" },
      { name: "JavaScript", evidence: "AI Outfit Finder's engine and the logic inside every single-file site" },
      { name: "TypeScript", evidence: "This portfolio (React + Vite), strict mode" },
      { name: "HTML & CSS", evidence: "Six responsive, dependency-free pages" },
    ],
  },
  {
    id: "frontend",
    title: "Frontend development",
    items: [
      { name: "Canvas 2D rendering", evidence: "ThatMinecraft's isometric voxel renderer; the Analyzer's particle field" },
      { name: "Responsive CSS", evidence: "Custom properties, grid, clamp() type scales — no frameworks" },
      {
        name: "Browser APIs",
        evidence: "IntersectionObserver, localStorage, Clipboard, File and paste upload, Blob export, requestAnimationFrame",
      },
      { name: "Accessibility", evidence: "ARIA states, focus management, keyboard paths, prefers-reduced-motion on every site" },
      { name: "On-device ML", evidence: "MediaPipe Face Mesh landmark scanning in the Heavenly Analyzer" },
    ],
  },
  {
    id: "backend",
    title: "Backend development",
    note: "Server-side work is Roblox game servers. The web projects are static by design and need no backend.",
    items: [
      { name: "Authoritative game services", evidence: "DEADSHIFT's RunContext — nine slices, one writer each, transactional updates" },
      { name: "Protocol design", evidence: "Versioned handshake, typed client/server channels, per-channel rate limits" },
      { name: "Schema validation", evidence: "Runtime payload validators run before any state mutation" },
      { name: "Deterministic generation", evidence: "bit32 Mulberry32 / SplitMix32 PRNGs, derived sub-streams, validated manifests" },
      { name: "Replication", evidence: "Monotonic snapshots and deltas, stale rejection and gap resync" },
    ],
  },
  {
    id: "frameworks",
    title: "Frameworks & libraries",
    items: [
      { name: "React 19", evidence: "Component architecture for this portfolio" },
      { name: "Vite 8", evidence: "Build tooling — no runtime cost" },
      { name: "MediaPipe Face Mesh", evidence: "Heavenly Analyzer, lazy-loaded from CDN with timeout" },
      { name: "Nothing else, on purpose", evidence: "Six sites ship as vanilla JavaScript with zero runtime dependencies" },
    ],
  },
  {
    id: "tools",
    title: "Development tools",
    items: [
      { name: "Git & GitHub", evidence: "Branches, pull requests, milestones, conventional commits" },
      { name: "Rojo 7.7", evidence: "File-to-Studio sync and .rbxl builds for DEADSHIFT" },
      { name: "Selene · StyLua · luau-lsp", evidence: "Lint, format and strict type analysis, pinned through Rokit" },
      { name: "GitHub Pages & Actions", evidence: "Six live sites; this site's deployment pipeline" },
      { name: "Node.js", evidence: "Build tooling and the GitHub data snapshot" },
    ],
  },
  {
    id: "platforms",
    title: "Platforms & infrastructure",
    items: [
      {
        name: "Roblox",
        evidence: "ReplicatedStorage / ServerScriptService layout, CollectionService tags, PhysicsService collision groups",
      },
      { name: "GitHub Pages", evidence: "Static hosting for every web project" },
      { name: "Roblox Studio + Rojo", evidence: "Two-way sync: Studio owns world assets, Git owns code and contracts" },
    ],
  },
];
