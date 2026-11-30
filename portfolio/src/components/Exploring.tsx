import { exploring } from "../data/exploring";
import { Section } from "./Section";
import "./Exploring.css";

export function Exploring() {
  return (
    <Section
      id="exploring"
      index="07"
      label="Currently exploring"
      title="On the bench."
      lede="Only what is demonstrably in progress: the open Milestone 2 pull request and the November renderer work. Nothing abandoned, nothing imagined."
    >
      <ul className="exploring" data-reveal>
        {exploring.map((item) => (
          <li key={item.title} className="exploring__item">
            <div className="exploring__head">
              <h3 className="exploring__title">{item.title}</h3>
              <span className={`exploring__state exploring__state--${item.state === "building now" ? "now" : "next"}`}>
                {item.state}
              </span>
            </div>
            <p className="exploring__body">{item.body}</p>
            <p className="mono exploring__where">{item.where}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}
