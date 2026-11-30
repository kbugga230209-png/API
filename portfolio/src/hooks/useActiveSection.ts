import { useEffect, useState } from "react";

/**
 * Tracks which page section is currently crossing the middle band of the viewport,
 * for `aria-current` on the navigation links.
 */
export function useActiveSection(ids: readonly string[], enabled: boolean) {
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled || !("IntersectionObserver" in window)) return;

    const sections = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    if (sections.length === 0) return;

    const visible = new Map<string, number>();

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.set(entry.target.id, entry.intersectionRatio);
          else visible.delete(entry.target.id);
        }
        // Prefer the first section in document order that intersects the band.
        const first = sections.find((s) => visible.has(s.id));
        setActive(first ? first.id : null);
      },
      // A thin band around 40–55% of the viewport height decides "current".
      { rootMargin: "-40% 0px -50% 0px", threshold: 0 },
    );

    for (const section of sections) observer.observe(section);
    return () => observer.disconnect();
  }, [ids, enabled]);

  return active;
}
