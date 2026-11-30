/** Site-wide identity and the only public contact method (displayed on the owner's own sites). */
export const site = {
  name: "Kush",
  role: "Game systems & web developer",
  headline: "Designing game systems from the protocol up.",
  url: "https://kbugga230209-png.github.io/portfolio/",
  github: {
    login: "kbugga230209-png",
    url: "https://github.com/kbugga230209-png",
  },
  discord: {
    handle: "itz_crime_9",
  },
} as const;

export const nav = [
  { id: "about", label: "About" },
  { id: "arsenal", label: "Arsenal" },
  { id: "projects", label: "Projects" },
  { id: "milestones", label: "Milestones" },
  { id: "journey", label: "Journey" },
  { id: "github", label: "GitHub" },
  { id: "exploring", label: "Exploring" },
] as const;
