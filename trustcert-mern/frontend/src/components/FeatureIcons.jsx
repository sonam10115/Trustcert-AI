// Small inline SVG icon set — no external icon library required.
const iconProps = {
  width: 22,
  height: 22,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round",
  strokeLinejoin: "round",
};

export const icons = {
  hash: (
    <svg {...iconProps}>
      <path d="M5 8h14M5 16h14M9 4l-2 16M17 4l-2 16" />
    </svg>
  ),
  scan: (
    <svg {...iconProps}>
      <path d="M4 8V5a1 1 0 0 1 1-1h3M4 16v3a1 1 0 0 0 1 1h3M20 8V5a1 1 0 0 0-1-1h-3M20 16v3a1 1 0 0 1-1 1h-3" />
      <path d="M4 12h16" strokeDasharray="1.5 3" />
    </svg>
  ),
  qr: (
    <svg {...iconProps}>
      <rect x="4" y="4" width="6" height="6" rx="1" />
      <rect x="14" y="4" width="6" height="6" rx="1" />
      <rect x="4" y="14" width="6" height="6" rx="1" />
      <path d="M14 14h3M14 17h6M14 20h3M20 14v3M20 19.5v.5" />
    </svg>
  ),
  gauge: (
    <svg {...iconProps}>
      <path d="M4 14a8 8 0 1 1 16 0" />
      <path d="M12 14l4-5" />
      <path d="M12 14a1.5 1.5 0 1 0 0-.01" fill="currentColor" />
    </svg>
  ),
  radar: (
    <svg {...iconProps}>
      <circle cx="12" cy="12" r="9" opacity="0.35" />
      <circle cx="12" cy="12" r="5.5" opacity="0.6" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
      <path d="M12 12l6-6" />
    </svg>
  ),
  shield: (
    <svg {...iconProps}>
      <path d="M12 3l7 3v6c0 4.5-3 8.2-7 9-4-.8-7-4.5-7-9V6l7-3z" />
      <path d="M9.2 12l2 2 3.6-4" />
    </svg>
  ),
  upload: (
    <svg {...iconProps}>
      <path d="M12 16V4M12 4l-4 4M12 4l4 4" />
      <path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
    </svg>
  ),
  layers: (
    <svg {...iconProps}>
      <path d="M12 3l8 4.5-8 4.5-8-4.5L12 3z" />
      <path d="M4 12l8 4.5 8-4.5" />
      <path d="M4 16.5l8 4.5 8-4.5" />
    </svg>
  ),
};
