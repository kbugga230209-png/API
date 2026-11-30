import { arsenal } from "../data/arsenal";
import { Section } from "./Section";
import "./Arsenal.css";

export function Arsenal() {
  return (
    <Section
      id="arsenal"
      index="02"
      label="Technical arsenal"
      title="Tools I have actually shipped with."
      lede="Every entry is backed by a repository on the account — or by this site, where stated. Nothing is listed because it is popular."
    >
      <div className="arsenal-grid" data-reveal>
        {arsenal.map((group) => (
          <section key={group.id} className="arsenal-group" aria-labelledby={`arsenal-${group.id}`}>
            <header className="arsenal-group__head">
              <h3 id={`arsenal-${group.id}`} className="arsenal-group__title">
                {group.title}
              </h3>
              {group.note ? <p className="arsenal-group__note">{group.note}</p> : null}
            </header>
            <ul className="arsenal-group__items">
              {group.items.map((item) => (
                <li key={item.name} className="arsenal-item">
                  <span className="arsenal-item__name">{item.name}</span>
                  <span className="arsenal-item__evidence">{item.evidence}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Section>
  );
}
