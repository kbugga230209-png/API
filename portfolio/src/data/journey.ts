export interface JourneyEntry {
  period: string;
  title: string;
  body: string;
  repos: string[];
  emphasis?: boolean;
}

/** Chronological, built from repository creation dates, commit history and merged pull requests. */
export const journey: JourneyEntry[] = [
  {
    period: "Mar 2026",
    title: "First pages",
    body: "The account opened on 1 March. Within a day: Heavenly, the Heavenly Dossier and the first sketch of ThatMinecraft. The Heavenly Analyzer followed on 6 March and AI Outfit Finder on 14 March. Two weeks of single-file HTML with inline CSS and JavaScript — learning by shipping, and most of the account's activity to date.",
    repos: ["Heaven", "Heavenly-site", "Heavenly-", "maxxing", "AiOutfit"],
  },
  {
    period: "Apr 2026",
    title: "LegaGMe",
    body: "Repository created on 6 April. It would sit empty until November, when it became the Legacy Board — the crew's persistent achievement tracker.",
    repos: ["LegaGMe"],
  },
  {
    period: "25 Nov 2026",
    title: "The audit",
    body: "Every site rebuilt with the same three questions: is it fast, is it honest, can everyone use it? The voxel renderer, the analyzer's measurements and the outfit engine were all rewritten; three dead sites went live.",
    repos: ["Heavenly-", "maxxing", "AiOutfit", "Heaven", "Heavenly-site", "LegaGMe"],
  },
  {
    period: "Nov 2026",
    title: "The systems turn",
    body: "The DEADSHIFT repository opened on 6 November. On the 29th, Milestone 1 merged, the World Asset Contract was finalised and Milestone 2 went up for review — twelve contributions in a single day. The shift: from pages that look right to systems that are right.",
    repos: ["API"],
    emphasis: true,
  },
];
