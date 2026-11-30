import { github } from "../data/github";
import { site } from "../data/site";
import { ContributionCalendar } from "./ContributionCalendar";
import { ArrowUpRight } from "./Icons";
import { Section } from "./Section";
import "./Activity.css";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function shortDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

function formatBytes(bytes: number): string {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

const LANG_COLORS: Record<string, string> = {
  HTML: "var(--accent)",
  Luau: "var(--accent-2)",
  JavaScript: "var(--text)",
  CSS: "var(--text-2)",
};

export function Activity() {
  const { contributions: c, languages, languageBytesTotal, pullRequests, pages, capturedAt } = github;
  const stats = [
    { value: github.publicRepos, label: "Public repositories" },
    { value: c.total, label: "Contributions" },
    { value: c.commits, label: "Commits" },
    { value: pullRequests.length, label: "Pull requests", note: `${pullRequests.filter((p) => p.state === "merged").length} merged · ${pullRequests.filter((p) => p.state === "open").length} open` },
  ];

  return (
    <Section
      id="github"
      index="06"
      label="GitHub activity"
      title="The account, as GitHub reports it."
      lede={
        <>
          Figures captured from the GitHub API on {shortDate(capturedAt)}. Nothing here is estimated; a metric that
          cannot be retrieved is left out rather than approximated.
        </>
      }
    >
      <dl className="stats" data-reveal>
        {stats.map((s) => (
          <div key={s.label} className="stats__item">
            <dd className="stats__value">{s.value}</dd>
            <dt className="stats__label">
              {s.label}
              {s.note ? <span className="stats__note">{s.note}</span> : null}
            </dt>
          </div>
        ))}
      </dl>

      <div className="activity" data-reveal>
        <div className="panel">
          <div className="panel__head">
            <h3 className="panel__title">Contribution activity</h3>
            <span className="mono panel__meta">
              {c.activeDays} active days · {pages.length} Pages sites
            </span>
          </div>
          <ContributionCalendar days={github.calendar.days} total={c.total} activeDays={c.activeDays} />
        </div>

        <div className="panel">
          <div className="panel__head">
            <h3 className="panel__title">Language distribution</h3>
            <span className="mono panel__meta">GitHub Linguist · bytes</span>
          </div>
          <div
            className="langbar"
            role="img"
            aria-label={languages.map((l) => `${l.name} ${((l.bytes / languageBytesTotal) * 100).toFixed(1)} percent`).join(", ")}
          >
            {languages.map((l) => (
              <span
                key={l.name}
                className="langbar__seg"
                style={{ width: `${(l.bytes / languageBytesTotal) * 100}%`, background: LANG_COLORS[l.name] ?? "var(--text-3)" }}
              />
            ))}
          </div>
          <ul className="langlist">
            {languages.map((l) => (
              <li key={l.name} className="langlist__row">
                <span className="langlist__swatch" style={{ background: LANG_COLORS[l.name] ?? "var(--text-3)" }} aria-hidden="true" />
                <span className="langlist__name">{l.name}</span>
                <span className="mono langlist__bytes">{formatBytes(l.bytes)}</span>
                <span className="mono langlist__pct">{((l.bytes / languageBytesTotal) * 100).toFixed(1)}%</span>
              </li>
            ))}
          </ul>
          <p className="panel__note">
            Linguist counts the inline scripts and styles inside single-file pages as HTML, so the HTML share overstates
            markup and understates JavaScript. Luau is DEADSHIFT alone.
          </p>
        </div>
      </div>

      <div className="panel panel--prs" data-reveal>
        <div className="panel__head">
          <h3 className="panel__title">Pull requests</h3>
          <span className="mono panel__meta">All repositories</span>
        </div>
        <ul className="prs">
          {pullRequests
            .slice()
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.number - a.number)
            .map((p) => (
              <li key={p.url} className="prs__row">
                <span className={`prs__state prs__state--${p.state}`}>{p.state === "merged" ? "Merged" : p.state === "open" ? "Open" : "Closed"}</span>
                <span className="mono prs__number">
                  {p.repo}#{p.number}
                </span>
                <a className="prs__title" href={p.url} target="_blank" rel="noreferrer noopener">
                  <span className="prs__text">{p.title}</span>
                  <ArrowUpRight className="icon" />
                </a>
                <time className="mono prs__date" dateTime={p.mergedAt ?? p.createdAt}>
                  {shortDate(p.mergedAt ?? p.createdAt)}
                </time>
              </li>
            ))}
        </ul>
      </div>

      <p className="activity__profile">
        <a className="link-chip" href={site.github.url} target="_blank" rel="noreferrer noopener">
          github.com/{site.github.login}
          <ArrowUpRight className="icon" />
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      </p>
    </Section>
  );
}
