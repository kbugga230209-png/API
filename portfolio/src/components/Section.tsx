import type { ReactNode } from "react";

interface SectionProps {
  id: string;
  index: string;
  label: string;
  title: string;
  lede?: ReactNode;
  children: ReactNode;
  /** Use a tighter top border for sections that follow a visual break. */
  flush?: boolean;
}

/** Consistent editorial header for every section: index + label on the left, title and lede on the right. */
export function Section({ id, index, label, title, lede, children }: SectionProps) {
  const headingId = `${id}-title`;
  return (
    <section id={id} className="section" aria-labelledby={headingId}>
      <div className="container">
        <header className="section-head" data-reveal>
          <div className="section-head__meta">
            <span className="section-head__index" aria-hidden="true">
              {index}
            </span>
            <span className="section-head__label">{label}</span>
          </div>
          <div>
            <h2 id={headingId} className="section-head__title">
              {title}
            </h2>
            {lede ? <p className="lede section-head__lede">{lede}</p> : null}
          </div>
        </header>
        {children}
      </div>
    </section>
  );
}
