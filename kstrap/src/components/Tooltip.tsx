import { useId, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Accessible tooltip: appears on hover AND on keyboard focus, and is wired with
 * aria-describedby so screen readers get the same explanation sighted users do.
 * Implemented locally (12 lines) rather than pulling a dependency.
 */
export function Tooltip({ content, children }: { content: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();

  return (
    <span
      className="relative inline-flex"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocusCapture={() => setOpen(true)}
      onBlurCapture={() => setOpen(false)}
    >
      <span aria-describedby={open ? id : undefined} className="inline-flex">
        {children}
      </span>
      {open && (
        <span
          role="tooltip"
          id={id}
          className={cn(
            "absolute bottom-full left-1/2 z-50 mb-2 w-max max-w-[16rem] -translate-x-1/2",
            "rounded-lg border border-charcoal-500/80 bg-graphite-800 px-2.5 py-1.5",
            "text-2xs font-normal leading-relaxed text-ash-200 shadow-panel",
            "animate-fade-up",
          )}
        >
          {content}
        </span>
      )}
    </span>
  );
}
