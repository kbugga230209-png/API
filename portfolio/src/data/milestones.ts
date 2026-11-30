export interface Milestone {
  index: string;
  date: string;
  title: string;
  description: string;
  evidence: { label: string; href: string };
}

const api = "https://github.com/kbugga230209-png/API";

/** Engineering accomplishments with a verifiable artefact behind each one. No awards, no certificates, no employers. */
export const milestones: Milestone[] = [
  {
    index: "01",
    date: "29 Nov 2026",
    title: "Milestone 1 shipped — the DEADSHIFT foundation",
    description:
      "Strict Luau types, the network protocol, schema validators and three baseline documents, merged through PR #2 after lint, format and strict type checks passed.",
    evidence: { label: "PR #2", href: `${api}/pull/2` },
  },
  {
    index: "02",
    date: "29 Nov 2026",
    title: "World Asset Contract v1.0",
    description:
      "A written boundary between code and world assets: 16 canonical CollectionService tags, 8 collision groups with a full pairwise matrix, prefab hierarchies and server-side extraction rules. Merged through PR #3.",
    evidence: { label: "PR #3", href: `${api}/pull/3` },
  },
  {
    index: "03",
    date: "29 Nov 2026",
    title: "Milestone 2 delivered for review",
    description:
      "Authoritative RunContext, deterministic generator, revisioned replication and nine test suites — about 4,700 lines across 13 files, opened as PR #4 and left unmerged pending review.",
    evidence: { label: "PR #4", href: `${api}/pull/4` },
  },
  {
    index: "04",
    date: "Nov 2026",
    title: "A 60 fps renderer reduced to one blit per frame",
    description:
      "ThatMinecraft drew roughly 12,000 canvas polygon fills every frame. Pre-rendering per light level and culling buried cubes turned that into a single drawImage — same seed, same terrain, same palette.",
    evidence: { label: "Heavenly-", href: "https://github.com/kbugga230209-png/Heavenly-" },
  },
  {
    index: "05",
    date: "Nov 2026",
    title: "Random scores became geometry",
    description:
      "The Heavenly Analyzer's measurements were rebuilt as deterministic landmark math against the true face midline. The same photograph now produces the same read-out every time.",
    evidence: { label: "maxxing", href: "https://github.com/kbugga230209-png/maxxing" },
  },
  {
    index: "06",
    date: "Nov 2026",
    title: "Four if-branches became an engine",
    description:
      "AI Outfit Finder's stub backend was removed and the inputs it had ignored now drive a real rule engine: six styles, three budget tiers, five slots, occasion and season logic.",
    evidence: { label: "AiOutfit", href: "https://github.com/kbugga230209-png/AiOutfit" },
  },
  {
    index: "07",
    date: "Nov 2026",
    title: "Six live sites, every one serving",
    description:
      "Three sites were dead on arrival — an extensionless file, an empty repository, a primary button with no handler. All six now build on GitHub Pages with a README, a share card and a favicon.",
    evidence: { label: "GitHub Pages", href: "https://github.com/kbugga230209-png" },
  },
];
