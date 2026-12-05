import type { ReactNode } from "react";

/**
 * Every HUD control draws its glyph through one stroke recipe, so the set reads
 * as a single hand-inked family instead of icons borrowed from different kits.
 */
function HudIcon({ children }: { children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      className="hud-icon"
      fill="none"
      focusable="false"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.8}
      viewBox="0 0 24 24"
    >
      {children}
    </svg>
  );
}

export function PauseIcon() {
  return (
    <HudIcon>
      <path d="M9 6.5v11M15 6.5v11" />
    </HudIcon>
  );
}

export function PlayIcon() {
  return (
    <HudIcon>
      <path d="M8.5 6.2v11.6c0 .6.6.9 1.1.6l8.6-5.8c.4-.3.4-.9 0-1.2L9.6 5.6c-.5-.3-1.1 0-1.1.6Z" />
    </HudIcon>
  );
}

export function FastIcon() {
  return (
    <HudIcon>
      <path d="M4.5 7v10l7-5-7-5ZM12.5 7v10l7-5-7-5Z" />
    </HudIcon>
  );
}

export function RecentreIcon() {
  return (
    <HudIcon>
      <circle cx="12" cy="12" r="6" />
      <circle cx="12" cy="12" r="1.6" />
      <path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3" />
    </HudIcon>
  );
}

export function LiveIcon() {
  return (
    <HudIcon>
      <path d="M2.8 12.2S6.3 6 12 6s9.2 6.2 9.2 6.2-3.5 6-9.2 6-9.2-6-9.2-6Z" />
      <circle cx="12" cy="12" r="2.7" />
    </HudIcon>
  );
}

export function BuildIcon() {
  return (
    <HudIcon>
      <path d="m3.8 11.2 8.2-6.6 8.2 6.6" />
      <path d="M6.2 9.6v9.6h11.6V9.6" />
      <path d="M10.2 19.2v-4.6h3.6v4.6" />
    </HudIcon>
  );
}

export function ShopIcon() {
  return (
    <HudIcon>
      <path d="M5.4 8.6h13.2l-1.2 10.6H6.6L5.4 8.6Z" />
      <path d="M9 8.6V7a3 3 0 0 1 6 0v1.6" />
    </HudIcon>
  );
}

export function SunIcon() {
  return (
    <HudIcon>
      <circle cx="12" cy="12" r="3.6" />
      <path d="M12 3.4v1.8M12 18.8v1.8M3.4 12h1.8M18.8 12h1.8M5.9 5.9l1.3 1.3M16.8 16.8l1.3 1.3M5.9 18.1l1.3-1.3M16.8 7.2l1.3-1.3" />
    </HudIcon>
  );
}

export function MoonIcon() {
  return (
    <HudIcon>
      <path d="M18.6 14.6A7 7 0 0 1 9.4 5.4a7 7 0 1 0 9.2 9.2Z" />
    </HudIcon>
  );
}
