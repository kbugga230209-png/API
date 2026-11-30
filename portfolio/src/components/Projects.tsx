import { featured, moreWork } from "../data/projects";
import { LinkList, ProjectFeature } from "./ProjectFeature";
import { Section } from "./Section";
import "./Projects.css";

export function Projects() {
  return (
    <Section
      id="projects"
      index="03"
      label="Featured projects"
      title="Selected work."
      lede="One active system and three completed builds. Each entry separates what exists in the repository from what is still on paper."
    >
      <div className="projects">
        {featured.map((project) => (
          <ProjectFeature key={project.id} project={project} />
        ))}
      </div>

      <div className="more-work" data-reveal>
        <div className="more-work__head">
          <h3 className="more-work__title">Also on the account</h3>
          <p className="more-work__lede">Smaller builds — complete, live, and honest about their size.</p>
        </div>
        <ul className="more-work__list">
          {moreWork.map((project) => (
            <li key={project.repoName} className="more-work__row">
              <div className="more-work__main">
                <p className="more-work__kind mono">{project.kind}</p>
                <h4 className="more-work__name">{project.name}</h4>
                <p className="more-work__summary">{project.summary}</p>
              </div>
              <LinkList links={project.links} className="link-row more-work__links" />
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}
