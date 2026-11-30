# Kush — personal portfolio

A single-page portfolio for **Kush** (GitHub: [`kbugga230209-png`](https://github.com/kbugga230209-png)), built with React 19, TypeScript and Vite, designed to deploy on GitHub Pages with no server and no runtime dependencies beyond React.

Dark editorial palette, hairline rules, Archivo / Hanken Grotesk / JetBrains Mono, self-hosted latin subsets. Every figure on the page is read from a dated snapshot of the GitHub API; every claim about a project links to the repository or pull request that backs it.

## Sections

| # | Section | What it contains |
|---|---|---|
| — | Hero | Name, headline, short introduction, GitHub link, projects button, Discord contact (copy button), an "at a glance" fact panel |
| 01 | About | Who I am as a developer, what interests me, how I work — plus four working principles |
| 02 | Technical arsenal | Languages, frontend, backend, frameworks, tools, platforms — each entry with the repository that evidences it |
| 03 | Featured projects | DEADSHIFT (active), ThatMinecraft, Heavenly Analyzer, AI Outfit Finder — purpose, problem, features, contribution, links; then three smaller builds |
| 04 | Achievements & milestones | Seven engineering accomplishments, each with an artefact (PR or repository) |
| 05 | Development journey | Chronological timeline from repository creation dates and merged PRs |
| 06 | GitHub activity | Public repo count, contributions, commits, pull requests, contribution calendar, language distribution — all from the API snapshot |
| 07 | Currently exploring | Only demonstrably in-progress work |
| — | Footer | Name, GitHub, Discord, copyright, build note |

## Develop

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build into dist/
npm run preview    # serve dist/ locally
```

Node 22 or newer. The production build is static files only — `dist/` can be served from anywhere.

### Refreshing GitHub figures

The site never calls the GitHub API at runtime, so there are no rate limits, no tokens in the bundle and no layout shift from late-arriving numbers. Figures live in `src/data/github.json` together with the date they were captured (shown in the GitHub activity section).

```bash
npm run data       # requires the gh CLI, authenticated as the account owner
```

The script reads the contribution calendar (GraphQL, owner-only), repository list, Linguist byte counts per repository, Pages status per repository and all authored pull requests.

### Regenerating brand assets

`public/og.png`, `public/favicon.svg`, `public/favicon-32.png`, `public/apple-touch-icon.png` and `public/icon-512.png` are generated from the site palette and typefaces:

```bash
pip install fonttools        # once
npm run assets               # python3 scripts/make-assets.py — needs ImageMagick and gh
```

## Project structure

```
index.html                 SEO + Open Graph metadata, JSON-LD, icons
public/                    static assets (og.png, favicons, .nojekyll)
src/
  main.tsx                 entry, error boundary
  App.tsx                  section composition
  styles/                  tokens.css (palette, type, spacing), base.css, layout.css
  data/
    site.ts                identity, nav, contact
    projects.ts            featured projects and smaller builds (content)
    arsenal.ts             technical arsenal with evidence
    milestones.ts          achievements
    journey.ts             timeline
    exploring.ts           current work
    github.json            API snapshot (generated)  · github.ts typed access
  components/              one folder-less component per section + its CSS
    visuals/               inline SVG diagrams for each featured project
  hooks/                   useReveal (scroll reveal), useActiveSection (nav state)
scripts/
  fetch-github.mjs         regenerates src/data/github.json
  make-assets.py          regenerates OG card and favicons
  publish.sh              publishes this folder as its own GitHub repository
.github/workflows/deploy.yml   GitHub Pages deploy (activates once this folder is a repository root)
```

## Deployment

### Option A — dedicated repository (recommended)

The brief asks for a dedicated portfolio repository. `scripts/publish.sh` creates one from this folder without disturbing the repository the folder currently lives in:

```bash
npm run publish -- portfolio --public
```

That splits `portfolio/` into its own commit history, creates `kbugga230209-png/portfolio`, pushes it to `main`, and enables GitHub Pages through the bundled workflow. The site is then live at `https://kbugga230209-png.github.io/portfolio/`.

Nothing is created or made public unless you pass `--public` or `--private` explicitly. GitHub Pages for a personal account needs a public repository (private repositories need a paid plan).

If you choose a different repository name, update the two absolute URLs in `index.html` (`canonical`, `og:url`, `og:image`, `twitter:image`, JSON-LD `url`) — the script prints the exact command.

### Option B — GitHub Pages from the current repository

Copy `.github/workflows/deploy.yml` to the host repository's `.github/workflows/portfolio-pages.yml` and add a working directory to both `run` steps:

```yaml
      - run: npm ci
        working-directory: portfolio
      - run: npm run build
        working-directory: portfolio
```

Then set *Settings → Pages → Source* to *GitHub Actions*. The site is served under the repository's path (e.g. `/API/`); because Vite's `base` is relative, no rebuild is needed — but the absolute `canonical`/`og:image` URLs in `index.html` must point at that path.

## Content policy

- No personal data beyond the name, the GitHub profile and the Discord handle that is already public on the owner's own sites. No e-mail, location, phone or credentials anywhere in the repository.
- Projects are shown only as far as they exist: DEADSHIFT is labelled *active*, with Milestone 1 *merged*, Milestone 2 *in review* and later milestones *designed, not yet built*.
- Every number is from the dated API snapshot; see `CONTENT_SOURCES.md` for the evidence behind each claim.

## Fonts

Archivo, Hanken Grotesk and JetBrains Mono are self-hosted (latin subsets, `woff2`) under the SIL Open Font License — license texts are in `src/assets/fonts/`. No third-party font requests at runtime.

## License

No license has been added to the code — that is the owner's decision. The font files remain under the OFL (see above).
