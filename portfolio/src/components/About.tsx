import { Section } from "./Section";
import "./About.css";

const principles = [
  {
    title: "Spec before code",
    body: "Every system starts as a written contract — types, bounds, and who is allowed to write what.",
  },
  {
    title: "The server decides",
    body: "Clients send requests. The server validates, mutates and replicates. Never the other way round.",
  },
  {
    title: "Same input, same output",
    body: "Seeded generation and deterministic measurement. No hidden randomness, no surprises in review.",
  },
  {
    title: "Numbers you can back up",
    body: "No fabricated statistics, no fake loading bars, honest empty states — in products and on this page.",
  },
];

export function About() {
  return (
    <Section
      id="about"
      index="01"
      label="About"
      title="Systems first. Features second."
      lede="Who I am as a developer, what pulls me into the work, and how I go about it."
    >
      <div className="about__grid">
        <div className="prose" data-reveal>
          <p>
            I&apos;m Kush — a developer who got started by building things I wanted to exist: a lobby for my
            Minecraft crew that rendered an actual isometric world, a face analyzer that gave the same answer
            twice, a survival game whose rules are tight enough for a server to enforce them. The common thread
            is systems. I&apos;m happiest when I understand the model underneath and can prove it behaves.
          </p>
          <p>
            What interests me about technology is the part most players never see: who owns a piece of state,
            how randomness becomes reproducible, how a renderer stays inside its frame budget, how a client is
            told only what it needs and nothing it shouldn&apos;t have.
          </p>
          <p>
            My approach is to write the contract first — a design document, a type, a validation bound, a test
            that pins the behaviour — and then build against it. When something is wrong I fix the cause rather
            than the symptom: an analyzer that mixed random numbers into its scores became deterministic landmark
            geometry; a renderer that redrew twelve thousand polygons every frame became a single blit.
          </p>
          <p>
            The ambition, stated plainly: ship DEADSHIFT&apos;s ten-minute playable prototype — a squad, a night, a
            clean extraction, zero sync breakage — and keep growing into an engineer who designs systems, not just
            features, for Roblox and the web.
          </p>
        </div>

        <div className="principles" data-reveal>
          <p className="eyebrow principles__head">How I work</p>
          <ol className="principles__list">
            {principles.map((p, i) => (
              <li key={p.title} className="principles__item">
                <span className="principles__index mono" aria-hidden="true">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3 className="principles__title">{p.title}</h3>
                  <p className="principles__body">{p.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </Section>
  );
}
