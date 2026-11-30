import { journey } from "../data/journey";
import { Section } from "./Section";
import "./Journey.css";

export function Journey() {
  return (
    <Section
      id="journey"
      index="05"
      label="Development journey"
      title="From first page to first protocol."
      lede="Chronological, built from repository creation dates, commit history and merged pull requests. Commit counts are not milestones; shipped things are."
    >
      <ol className="journey" data-reveal>
        {journey.map((entry) => (
          <li key={entry.title} className={`journey__entry${entry.emphasis ? " journey__entry--emphasis" : ""}`}>
            <div className="journey__when">
              <time className="mono journey__period">{entry.period}</time>
            </div>
            <div className="journey__marker" aria-hidden="true" />
            <div className="journey__content">
              <h3 className="journey__title">{entry.title}</h3>
              <p className="journey__body">{entry.body}</p>
              <ul className="journey__repos" aria-label="Repositories from this period">
                {entry.repos.map((r) => (
                  <li key={r} className="journey__repo">
                    {r}
                  </li>
                ))}
              </ul>
            </div>
          </li>
        ))}
      </ol>
    </Section>
  );
}
