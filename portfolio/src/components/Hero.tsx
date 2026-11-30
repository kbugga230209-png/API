import { github } from "../data/github";
import { site } from "../data/site";
import { CopyButton } from "./CopyButton";
import { ArrowDown, ArrowUpRight } from "./Icons";
import "./Hero.css";

export function Hero() {
  return (
    <section id="top" className="hero" aria-labelledby="hero-name">
      <div className="container hero__grid">
        <div className="hero__main">
          <p className="eyebrow hero__eyebrow" data-reveal>
            Developer — Roblox systems &amp; the web
          </p>
          <h1 id="hero-name" className="hero__name" data-reveal>
            {site.name}
            <span className="sr-only"> — {site.role}</span>
          </h1>
          <p className="hero__headline" data-reveal>
            Designing game systems <em>from the protocol up.</em>
          </p>
          <p className="hero__intro" data-reveal>
            I build server-authoritative game systems in Luau and fast, honest web experiences in vanilla
            JavaScript. Right now that is <strong>DEADSHIFT</strong>, a cooperative procedural survival game for
            Roblox, whose state model, network protocol and generation pipeline were specified before a single
            gameplay script existed.
          </p>

          <div className="hero__actions" data-reveal>
            <a className="btn btn--primary" href="#projects">
              Explore projects
              <ArrowDown className="icon" />
            </a>
            <a className="btn" href={site.github.url} target="_blank" rel="noreferrer noopener">
              GitHub profile
              <ArrowUpRight className="icon" />
            </a>
          </div>

          <div className="hero__contact" data-reveal>
            <span className="eyebrow">Contact</span>
            <CopyButton label="Discord" value={site.discord.handle} />
          </div>
        </div>

        <aside className="hero__panel" aria-label="At a glance" data-reveal>
          <p className="hero__panel-head eyebrow">At a glance</p>
          <dl className="facts">
            <div className="facts__row">
              <dt>Now</dt>
              <dd>
                <span className="facts__dot" aria-hidden="true" />
                DEADSHIFT · Milestone 2 in review
              </dd>
            </div>
            <div className="facts__row">
              <dt>Focus</dt>
              <dd>Server-authoritative game systems · procedural generation · frame budgets</dd>
            </div>
            <div className="facts__row">
              <dt>Languages</dt>
              <dd>Luau · JavaScript · TypeScript · HTML &amp; CSS</dd>
            </div>
            <div className="facts__row">
              <dt>GitHub</dt>
              <dd>
                <a className="text-link" href="#github">
                  {github.publicRepos} public repositories · {github.contributions.total} contributions ·{" "}
                  {github.pullRequests.length} pull requests
                </a>
              </dd>
            </div>
          </dl>
        </aside>
      </div>
    </section>
  );
}
