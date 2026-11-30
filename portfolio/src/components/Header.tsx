import { useCallback, useEffect, useMemo, useState } from "react";
import { site, nav } from "../data/site";
import { useActiveSection } from "../hooks/useActiveSection";
import { ArrowUpRight } from "./Icons";

const SECTION_IDS = nav.map((n) => n.id);

export function Header() {
  const [open, setOpen] = useState(false);
  const active = useActiveSection(SECTION_IDS, true);

  const close = useCallback(() => setOpen(false), []);

  // Escape closes the mobile menu and returns focus to its toggle.
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        document.getElementById("nav-toggle")?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  // Leaving the mobile breakpoint with the menu open would leave a stale panel state.
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 60.0625rem)");
    const onChange = () => {
      if (mq.matches) setOpen(false);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const links = useMemo(
    () =>
      nav.map((item) => (
        <li key={item.id}>
          <a
            className="nav__link"
            href={`#${item.id}`}
            aria-current={active === item.id ? "true" : undefined}
            onClick={close}
          >
            {item.label}
          </a>
        </li>
      )),
    [active, close],
  );

  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <a className="brand" href="#top" aria-label={`${site.name} — back to top`} onClick={close}>
          <span className="brand__mark" aria-hidden="true" />
          <span>{site.name}</span>
          <span className="brand__meta">Portfolio</span>
        </a>

        <button
          id="nav-toggle"
          type="button"
          className="nav-toggle"
          aria-expanded={open}
          aria-controls="site-nav"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? "Close" : "Menu"}
        </button>

        <nav id="site-nav" className={open ? "nav is-open" : "nav"} aria-label="Primary">
          <ul className="nav__list">{links}</ul>
          <a
            className="btn nav__cta"
            href={site.github.url}
            target="_blank"
            rel="noreferrer noopener"
            onClick={close}
          >
            GitHub
            <ArrowUpRight className="icon" />
          </a>
        </nav>
      </div>
    </header>
  );
}
