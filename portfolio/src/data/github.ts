import raw from "./github.json";

export interface RepoInfo {
  name: string;
  url: string;
  createdAt: string;
  pushedAt: string;
  description: string | null;
  primaryLanguage: string | null;
  pagesUrl: string | null;
  isArchived: boolean;
}

export interface ContributionDay {
  date: string;
  count: number;
}

export interface LanguageInfo {
  name: string;
  bytes: number;
}

export interface PullRequestInfo {
  number: number;
  title: string;
  state: "merged" | "open" | "closed";
  repo: string;
  url: string;
  createdAt: string;
  mergedAt: string | null;
}

export interface GitHubSnapshot {
  login: string;
  profileUrl: string;
  capturedAt: string;
  accountCreatedAt: string;
  publicRepos: number;
  contributions: {
    total: number;
    commits: number;
    pullRequests: number;
    issues: number;
    reviews: number;
    repositoriesCreated: number;
    restricted: number;
    activeDays: number;
  };
  calendar: { from: string; to: string; days: ContributionDay[] };
  languages: LanguageInfo[];
  languageBytesTotal: number;
  pullRequests: PullRequestInfo[];
  pages: { repo: string; url: string; status: string }[];
  repos: RepoInfo[];
}

/**
 * The JSON import is typed structurally by the compiler except for string unions, which JSON
 * cannot express; the cast below is guarded by a cheap runtime check on the fields the UI relies on.
 */
const snapshot = raw as GitHubSnapshot;

if (
  typeof snapshot.publicRepos !== "number" ||
  typeof snapshot.contributions?.total !== "number" ||
  !Array.isArray(snapshot.repos) ||
  !Array.isArray(snapshot.languages) ||
  !Array.isArray(snapshot.calendar?.days)
) {
  throw new Error("src/data/github.json is malformed — regenerate it with: npm run data");
}

export const github: GitHubSnapshot = snapshot;

/** Look up a repository by name from the snapshot; throws at build time if the data is stale. */
export function repo(name: string): RepoInfo {
  const found = github.repos.find((r) => r.name === name);
  if (!found) {
    throw new Error(`Repository "${name}" is missing from src/data/github.json — run: npm run data`);
  }
  return found;
}

export const pr = (n: number): PullRequestInfo => {
  const found = github.pullRequests.find((p) => p.number === n);
  if (!found) {
    throw new Error(`Pull request #${n} is missing from src/data/github.json — run: npm run data`);
  }
  return found;
};
