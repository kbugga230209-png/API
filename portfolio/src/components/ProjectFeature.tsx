import { useRef, type ReactElement } from "react";
import { useScrollable } from "../hooks/useScrollable";
import type { FeaturedProject, ProjectLink, VisualKind } from "../data/projects";
import { ArchDiagram } from "./visuals/ArchDiagram";
import { CatalogueGrid } from "./visuals/CatalogueGrid";
import { LandmarkMesh } from "./visuals/LandmarkMesh";
import { VoxelScene } from "./visuals/VoxelScene";
import { ArrowUpRight } from "./Icons";

const VISUALS: Record<VisualKind, { wide: boolean; render: (cls: string) => ReactElement }> = {
  arch: { wide: true, render: (cls) => <ArchDiagram className={cls} /> },
  voxel: { wide: false, render: (cls) => <VoxelScene className={cls} /> },
  mesh: { wide: false, render: (cls) => <LandmarkMesh className={cls} /> },
  catalogue: { wide: true, render: (cls) => <CatalogueGrid className={cls} /> },
};

export function LinkList({ links, className = "link-row" }: { links: ProjectLink[]; className?: string }) {
  return (
    <ul className={className}>
      {links.map((link) => (
        <li key={link.href}>
          <a className="link-chip" href={link.href} target="_blank" rel="noreferrer noopener">
            {link.label}
            <ArrowUpRight className="icon" />
            <span className="sr-only">
              {" "}
              (opens in a new tab)
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}

export function ProjectFeature({ project }: { project: FeaturedProject }) {
  const visual = VISUALS[project.visual];
  const figureRef = useRef<HTMLElement>(null);
  const pannable = useScrollable(figureRef);
  return (
    <article className="project" id={project.id} aria-labelledby={`${project.id}-title`} data-reveal>
      <aside className="project__side">
        <p className="project__index eyebrow">{project.index}</p>
        <h3 id={`${project.id}-title`} className="project__name">
          {project.name}
        </h3>
        <p className={`project__status project__status--${project.status}`}>
          <span className="project__status-dot" aria-hidden="true" />
          {project.statusLabel}
        </p>

        <dl className="project__meta">
          <div>
            <dt>Role</dt>
            <dd>{project.role}</dd>
          </div>
          <div>
            <dt>Stack</dt>
            <dd>
              <ul className="project__stack" aria-label="Technologies used">
                {project.stack.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </dd>
          </div>
          <div>
            <dt>Period</dt>
            <dd>{project.period}</dd>
          </div>
        </dl>

        <LinkList links={project.links} className="link-row project__links" />
      </aside>

      <div className="project__body">
        <p className="project__tagline">{project.tagline}</p>

        <figure
          ref={figureRef}
          className={`project__visual${visual.wide ? " project__visual--wide" : ""}`}
          // A region that scrolls must be focusable so keyboard users can pan it.
          tabIndex={pannable ? 0 : undefined}
          aria-label={pannable ? `${project.name} — diagram, scrolls horizontally` : undefined}
        >
          {visual.wide ? <p className="visual-hint">Scroll sideways to pan the diagram</p> : null}
          {visual.render("project__visual-svg")}
          <figcaption className="project__visual-caption">{project.visualCaption}</figcaption>
        </figure>

        <div className="project__twocol">
          <div>
            <h4 className="project__h4">Purpose</h4>
            <p>{project.purpose}</p>
          </div>
          <div>
            <h4 className="project__h4">Problem it solves</h4>
            <p>{project.problem}</p>
          </div>
        </div>

        {project.featureGroups.map((group) => (
          <section key={group.title} className="project__group">
            <h4 className="project__h4">{group.title}</h4>
            <ul className="project__features">
              {group.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        ))}

        <div className="project__group">
          <h4 className="project__h4">My contribution</h4>
          <p>{project.contributions}</p>
        </div>
      </div>
    </article>
  );
}
