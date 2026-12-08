import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

interface PanelProps {
  children: ReactNode;
  className?: string;
  /** A quieter surface for nested content. */
  quiet?: boolean;
  as?: "section" | "article" | "div";
}

export function Panel({ children, className, quiet, as: Tag = "section" }: PanelProps) {
  return (
    <Tag className={cn(quiet ? "k-panel-quiet" : "k-panel", "p-5", className)}>{children}</Tag>
  );
}

interface PanelHeaderProps {
  title: string;
  hint?: string;
  action?: ReactNode;
}

export function PanelHeader({ title, hint, action }: PanelHeaderProps) {
  return (
    <header className="mb-4 flex items-start justify-between gap-4">
      <div>
        <h2 className="text-[0.95rem] font-semibold leading-tight">{title}</h2>
        {hint && <p className="mt-1 max-w-prose text-xs leading-relaxed text-ash-400">{hint}</p>}
      </div>
      {action}
    </header>
  );
}
