import { useEffect } from "react";

/**
 * Reveals every `[data-reveal]` element once it scrolls into view.
 *
 * The hidden state itself is applied by CSS only when `prefers-reduced-motion` is
 * not set and JS is present (see base.css), so this hook never has to restore
 * visibility for users who should not see motion. A safety timer reveals anything
 * the observer has not reported, so content can never remain hidden.
 */
export function useReveal() {
  useEffect(() => {
    const elements = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));
    if (elements.length === 0) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion || !("IntersectionObserver" in window)) {
      for (const el of elements) el.classList.add("is-in");
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in");
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.08, rootMargin: "0px 0px -8% 0px" },
    );

    for (const el of elements) observer.observe(el);

    const safety = window.setTimeout(() => {
      for (const el of elements) el.classList.add("is-in");
      observer.disconnect();
    }, 2500);

    return () => {
      window.clearTimeout(safety);
      observer.disconnect();
    };
  }, []);
}
