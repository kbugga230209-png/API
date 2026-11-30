#!/usr/bin/env node
/**
 * Captures verified GitHub figures for the portfolio into src/data/github.json.
 *
 * The site never calls the GitHub API at runtime: every number shown is read from
 * this snapshot, which records the date it was captured. Re-run with `npm run data`.
 *
 * Requires the `gh` CLI, authenticated as the account owner (the contribution
 * calendar is only available through GraphQL to the authenticated user).
 */
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const OWNER = "kbugga230209-png";
const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(HERE, "../src/data/github.json");

function gh(args, { quiet = false } = {}) {
  return execFileSync("gh", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", quiet ? "ignore" : "inherit"],
  });
}

function gql(query, variables = {}) {
  // `gh api graphql` takes the query via -f query=… and every other -f key as a variable.
  const args = ["api", "graphql", "-f", `query=${query}`];
  for (const [key, value] of Object.entries(variables)) {
    args.push("-f", `${key}=${String(value)}`);
  }
  return JSON.parse(gh(args)).data;
}

const today = new Date().toISOString().slice(0, 10);

// --- Profile, repositories and contribution collection ------------------------
const data = gql(
  `
  query($login: String!) {
    user(login: $login) {
      login
      createdAt
      url
      repositories(first: 100, ownerAffiliations: OWNER, isFork: false) {
        totalCount
        nodes {
          name
          url
          createdAt
          pushedAt
          description
          isPrivate
          isArchived
          primaryLanguage { name }
        }
      }
    }
    viewer {
      contributionsCollection {
        totalCommitContributions
        totalIssueContributions
        totalPullRequestContributions
        totalPullRequestReviewContributions
        totalRepositoryContributions
        restrictedContributionsCount
        contributionCalendar {
          totalContributions
          weeks { contributionDays { date contributionCount } }
        }
      }
    }
  }
  `,
  { login: OWNER },
);

const user = data.user;
const cc = data.viewer.contributionsCollection;
const allDays = cc.contributionCalendar.weeks.flatMap((w) => w.contributionDays);
const activeDays = allDays.filter((d) => d.contributionCount > 0).map((d) => ({ date: d.date, count: d.contributionCount }));

// --- Languages per public repository (GitHub Linguist byte counts) ------------
const languages = new Map();
for (const repo of user.repositories.nodes) {
  if (repo.isPrivate) continue;
  const langs = JSON.parse(gh(["api", `repos/${OWNER}/${repo.name}/languages`]));
  for (const [name, bytes] of Object.entries(langs)) {
    languages.set(name, (languages.get(name) ?? 0) + bytes);
  }
}
const languageList = [...languages.entries()]
  .map(([name, bytes]) => ({ name, bytes }))
  .sort((a, b) => b.bytes - a.bytes);

// --- GitHub Pages status per repository ---------------------------------------
const pages = [];
for (const repo of user.repositories.nodes) {
  try {
    const p = JSON.parse(gh(["api", `repos/${OWNER}/${repo.name}/pages`], { quiet: true }));
    pages.push({ repo: repo.name, url: p.html_url, status: p.status });
  } catch {
    // Pages not enabled — omit silently.
  }
}

// --- Pull requests authored by the owner (any repository) ---------------------
const search = JSON.parse(
  gh(["api", "-X", "GET", "search/issues", "-f", `q=author:${OWNER} is:pr`, "-f", "per_page=50"]),
);
const pullRequests = search.items.map((it) => ({
  number: it.number,
  title: it.title,
  state: it.pull_request?.merged_at ? "merged" : it.state.toLowerCase(),
  repo: it.repository_url.split("/").slice(-1)[0],
  url: it.html_url,
  createdAt: it.created_at.slice(0, 10),
  mergedAt: it.pull_request?.merged_at ? it.pull_request.merged_at.slice(0, 10) : null,
}));

const snapshot = {
  login: user.login,
  profileUrl: user.url,
  capturedAt: today,
  accountCreatedAt: user.createdAt.slice(0, 10),
  publicRepos: user.repositories.nodes.filter((r) => !r.isPrivate).length,
  contributions: {
    total: cc.contributionCalendar.totalContributions,
    commits: cc.totalCommitContributions,
    pullRequests: cc.totalPullRequestContributions,
    issues: cc.totalIssueContributions,
    reviews: cc.totalPullRequestReviewContributions,
    repositoriesCreated: cc.totalRepositoryContributions,
    restricted: cc.restrictedContributionsCount,
    activeDays: activeDays.length,
  },
  calendar: {
    from: allDays[0]?.date ?? today,
    to: allDays.at(-1)?.date ?? today,
    days: activeDays,
  },
  languages: languageList,
  languageBytesTotal: languageList.reduce((n, l) => n + l.bytes, 0),
  pullRequests,
  pages,
  repos: user.repositories.nodes.map((r) => ({
    name: r.name,
    url: r.url,
    createdAt: r.createdAt.slice(0, 10),
    pushedAt: r.pushedAt.slice(0, 10),
    description: r.description,
    primaryLanguage: r.primaryLanguage?.name ?? null,
    pagesUrl: pages.find((p) => p.repo === r.name)?.url ?? null,
    isArchived: r.isArchived,
  })),
};

writeFileSync(OUT, JSON.stringify(snapshot, null, 2) + "\n");
console.log(`Wrote ${OUT}`);
console.log(
  `  ${snapshot.publicRepos} public repos · ${snapshot.contributions.total} contributions · ` +
    `${snapshot.contributions.commits} commits · ${snapshot.pullRequests.length} PRs · ` +
    `${snapshot.pages.length} Pages sites · languages: ${languageList.map((l) => l.name).join(", ")}`,
);
