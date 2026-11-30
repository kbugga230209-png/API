import { site } from "../data/site";
import { CopyButton } from "./CopyButton";
import { ArrowUpRight } from "./Icons";

export function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="site-footer">
      <div className="container site-footer__grid">
        <div>
          <p className="site-footer__name">{site.name}</p>
          <p className="site-footer__role">{site.role}. Roblox systems in Luau; honest pages in vanilla JavaScript.</p>
        </div>

        <div className="site-footer__links">
          <a href={site.github.url} target="_blank" rel="noreferrer noopener">
            GitHub
            <span className="mono">github.com/{site.github.login}</span>
            <ArrowUpRight className="icon" />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
          <CopyButton label="Discord" value={site.discord.handle} variant="chip" />
          <a href="#top">Back to top</a>
        </div>

        <div className="site-footer__meta">
          <span>© {year} {site.name}</span>
          <span>Built with React, TypeScript and Vite</span>
          <span>Hosted on GitHub Pages</span>
        </div>
      </div>
    </footer>
  );
}
