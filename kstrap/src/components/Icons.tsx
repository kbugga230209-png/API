/**
 * Hand-drawn icon set (1.5px stroke, 20×20 grid, currentColor).
 *
 * Deliberately not an icon library: the whole set is ~60 lines, has no dependency,
 * inherits colour and size from the parent, and gives the UI one consistent stroke
 * weight. Decorative by default (aria-hidden) — labels carry the meaning.
 */
type IconProps = { className?: string };

const base = {
  width: 20,
  height: 20,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.5,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

export const IconDashboard = ({ className }: IconProps) => (
  <svg {...base} className={className}>
    <rect x="3" y="3" width="7.5" height="7.5" rx="1.5" />
    <rect x="13.5" y="3" width="7.5" height="4.5" rx="1.5" />
    <rect x="13.5" y="10.5" width="7.5" height="10.5" rx="1.5" />
    <rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5" />
  </svg>
);

export const IconRocket = ({ className }: IconProps) => (
  <svg {...base} className={className}>
    <path d="M12 3c3.5 1.5 6 5 6 9l-3 3H9l-3-3c0-4 2.5-7.5 6-9Z" />
    <circle cx="12" cy="10" r="1.6" />
    <path d="M9 18c-1.2 1-1.8 2.2-2 3.5 1.4-.2 2.6-.8 3.6-2M15 18c1.2 1 1.8 2.2 2 3.5-1.4-.2-2.6-.8-3.6-2" />
  </svg>
);

export const IconGauge = ({ className }: IconProps) => (
  <svg {...base} className={className}>
    <path d="M4 17a8.5 8.5 0 1 1 16 0" />
    <path d="m12 17 4-4.5" />
    <circle cx="12" cy="17" r="1.2" />
  </svg>
);

export const IconSliders = ({ className }: IconProps) => (
  <svg {...base} className={className}>
    <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
    <circle cx="15" cy="7" r="2" />
    <circle cx="9" cy="17" r="2" />
  </svg>
);

export const IconPuzzle = ({ className }: IconProps) => (
  <svg {...base} className={className}>
    <path d="M10 4a2 2 0 1 1 4 0v1h3a1 1 0 0 1 1 1v3h1a2 2 0 1 1 0 4h-1v3a1 1 0 0 1-1 1h-3v-1a2 2 0 1 0-4 0v1H7a1 1 0 0 1-1-1v-3H5a2 2 0 1 1 0-4h1V6a1 1 0 0 1 1-1h3V4Z" />
  </svg>
);

export const IconSignal = ({ className }: IconProps) => (
  <svg {...base} className={className}>
    <path d="M3 20h.01M8 20v-4M13 20v-8M18 20V8" />
  </svg>
);

export const IconLayers = ({ className }: IconProps) => (
  <svg {...base} className={className}>
    <path d="m12 3 8 4.5-8 4.5-8-4.5L12 3Z" />
    <path d="m4 12 8 4.5 8-4.5M4 16.5 12 21l8-4.5" />
  </svg>
);

export const IconChip = ({ className }: IconProps) => (
  <svg {...base} className={className}>
    <rect x="7" y="7" width="10" height="10" rx="1.5" />
    <path d="M10 3v2M14 3v2M10 19v2M14 19v2M3 10h2M3 14h2M19 10h2M19 14h2" />
  </svg>
);

export const IconCog = ({ className }: IconProps) => (
  <svg {...base} className={className}>
    <circle cx="12" cy="12" r="3" />
    <path d="M12 2.5v2.2M12 19.3v2.2M4.2 7.2l1.9 1.1M17.9 15.7l1.9 1.1M4.2 16.8l1.9-1.1M17.9 8.3l1.9-1.1" />
  </svg>
);

export const IconStethoscope = ({ className }: IconProps) => (
  <svg {...base} className={className}>
    <path d="M6 3v6a4 4 0 0 0 8 0V3" />
    <path d="M10 13v2a5 5 0 0 0 10 0v-2" />
    <circle cx="20" cy="11" r="1.6" />
  </svg>
);

export const IconPlay = ({ className }: IconProps) => (
  <svg {...base} className={className} fill="currentColor" stroke="none">
    <path d="M8 5.5v13l11-6.5-11-6.5Z" />
  </svg>
);

export const IconShield = ({ className }: IconProps) => (
  <svg {...base} className={className}>
    <path d="M12 3 5 6v6c0 4.2 2.9 7.4 7 9 4.1-1.6 7-4.8 7-9V6l-7-3Z" />
    <path d="m9 12 2 2 4-4" />
  </svg>
);

export const IconAlert = ({ className }: IconProps) => (
  <svg {...base} className={className}>
    <path d="M12 4 3 20h18L12 4Z" />
    <path d="M12 10v4M12 17h.01" />
  </svg>
);

export const IconInfo = ({ className }: IconProps) => (
  <svg {...base} className={className}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5M12 8h.01" />
  </svg>
);
