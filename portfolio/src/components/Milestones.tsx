import { milestones } from "../data/milestones";
import { ArrowUpRight } from "./Icons";
import { Section } from "./Section";
import "./Milestones.css";

export function Milestones() {
  return (
    <Section
      id="milestones"
      index="04"
      label="Achievements & milestones"
      title="What is done, and what it proved."
      lede="Engineering accomplishments only — each with an artefact you can open. No awards, certificates or job titles, because none are claimed."
    >
      <ol className="milestones" data-reveal>
        {milestones.map((m) => (
          <li key={m.index} className="milestone">
            <span className="milestone__index mono" aria-hidden="true">
              {m.index}
            </span>
            <div className="milestone__main">
              <h3 className="milestone__title">{m.title}</h3>
              <p className="milestone__body">{m.description}</p>
            </div>
            <div className="milestone__meta">
              <time className="mono milestone__date">{m.date}</time>
              <a className="link-chip" href={m.evidence.href} target="_blank" rel="noreferrer noopener">
                {m.evidence.label}
                <ArrowUpRight className="icon" />
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </div>
          </li>
        ))}
      </ol>
    </Section>
  );
}
