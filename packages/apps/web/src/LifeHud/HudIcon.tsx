import type { ReactNode } from "react";

/**
 * Every HUD control draws its glyph through one stroke recipe, so the set reads
 * as a single hand-inked family instead of icons borrowed from different kits.
 */
export const HudIcon = ({ children }: { children: ReactNode }) => {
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
};

export const PauseIcon = () => {
  return (
    <HudIcon>
      <path d="M9 6.5v11M15 6.5v11" />
    </HudIcon>
  );
};

export const PlayIcon = () => {
  return (
    <HudIcon>
      <path d="M8.5 6.2v11.6c0 .6.6.9 1.1.6l8.6-5.8c.4-.3.4-.9 0-1.2L9.6 5.6c-.5-.3-1.1 0-1.1.6Z" />
    </HudIcon>
  );
};

export const RecentreIcon = () => {
  return (
    <HudIcon>
      <circle cx="12" cy="12" r="6" />
      <circle cx="12" cy="12" r="1.6" />
      <path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3" />
    </HudIcon>
  );
};

export const LiveIcon = () => {
  return (
    <HudIcon>
      <path d="M2.8 12.2S6.3 6 12 6s9.2 6.2 9.2 6.2-3.5 6-9.2 6-9.2-6-9.2-6Z" />
      <circle cx="12" cy="12" r="2.7" />
    </HudIcon>
  );
};

export const BuildIcon = () => {
  return (
    <HudIcon>
      <path d="m3.8 11.2 8.2-6.6 8.2 6.6" />
      <path d="M6.2 9.6v9.6h11.6V9.6" />
      <path d="M10.2 19.2v-4.6h3.6v4.6" />
    </HudIcon>
  );
};

export const BlockIcon = () => {
  return (
    <HudIcon>
      <path d="m12 3.8 7.4 4.1v8.2L12 20.2l-7.4-4.1V7.9L12 3.8Z" />
      <path d="m4.6 7.9 7.4 4.1 7.4-4.1M12 12v8.2" />
    </HudIcon>
  );
};

export const PathIcon = () => {
  return (
    <HudIcon>
      <path d="M8.4 20.2c-.6-4 5.8-4.6 5.8-8.2 0-3-4.2-3.4-3.8-8.2" />
      <path d="M17.4 20.2c.2-3.6 3-4.4 3-8.2 0-3.4-3.6-4-3.6-8.2" transform="translate(-1.4)" />
    </HudIcon>
  );
};

export const PaintIcon = () => {
  return (
    <HudIcon>
      <path d="M5 5.2h12.4v4.6H5z" />
      <path d="M17.4 7.4h2.2v4.4H12v3.2" />
      <path d="M10.6 15h2.8v5.2h-2.8z" />
    </HudIcon>
  );
};

export const HouseIcon = () => {
  return (
    <HudIcon>
      <path d="M5.4 11v8.6h13.2V11" />
      <path d="M3.6 12 12 4.4l8.4 7.6" />
      <path d="M10.2 19.6v-4.4h3.6v4.4" />
    </HudIcon>
  );
};

export const TowerIcon = () => {
  return (
    <HudIcon>
      <path d="M12 3 6.4 10.6h11.2L12 3Z" />
      <path d="M7.8 10.6v9.6h8.4v-9.6" />
      <path d="M12 13.4v2.4" />
    </HudIcon>
  );
};

export const CastleIcon = () => {
  return (
    <HudIcon>
      <path d="M4.4 20V7.2h3v2.4h3V7.2h3.2v2.4h3V7.2h3V20Z" />
      <path d="M9.8 20v-3.4a2.2 2.2 0 0 1 4.4 0V20" />
    </HudIcon>
  );
};

export const KeepIcon = () => {
  return (
    <HudIcon>
      <path d="M7.4 20.2v-9.4L6 9V5h2.6v1.8h2.2V5h2.4v1.8h2.2V5H18v4l-1.4 1.8v9.4Z" />
      <path d="M12 13v2.6" />
    </HudIcon>
  );
};

export const SoundIcon = () => {
  return (
    <HudIcon>
      <path d="M4.4 9.8v4.4h3l4.2 3.6V6.2L7.4 9.8Z" />
      <path d="M15 9.4a4 4 0 0 1 0 5.2M17.6 7a7.4 7.4 0 0 1 0 10" />
    </HudIcon>
  );
};

export const MutedIcon = () => {
  return (
    <HudIcon>
      <path d="M4.4 9.8v4.4h3l4.2 3.6V6.2L7.4 9.8Z" />
      <path d="m15.4 9.8 4.4 4.4M19.8 9.8l-4.4 4.4" />
    </HudIcon>
  );
};

export const RemoveIcon = () => {
  return (
    <HudIcon>
      <path d="m12.6 4.6 6.8 6.8-2.6 2.6L10 7.2z" />
      <path d="m11.3 10.6-6.6 6.6a1.5 1.5 0 0 0 2.1 2.1l6.6-6.6" />
    </HudIcon>
  );
};

export const UndoIcon = () => {
  return (
    <HudIcon>
      <path d="M9 14 4.5 9.5 9 5" />
      <path d="M4.5 9.5h9.5a5 5 0 0 1 0 10h-3" />
    </HudIcon>
  );
};

export const RedoIcon = () => {
  return (
    <HudIcon>
      <path d="m15 14 4.5-4.5L15 5" />
      <path d="M19.5 9.5H10a5 5 0 0 0 0 10h3" />
    </HudIcon>
  );
};

export const BuyIcon = () => {
  return (
    <HudIcon>
      <path d="M5.4 8.6h13.2l-1.2 10.6H6.6L5.4 8.6Z" />
      <path d="M9 8.6V7a3 3 0 0 1 6 0v1.6" />
    </HudIcon>
  );
};

export const GroceriesIcon = () => {
  return (
    <HudIcon>
      <path d="M3.8 9.8h16.4l-1.7 8.4a1.6 1.6 0 0 1-1.6 1.3H7.1a1.6 1.6 0 0 1-1.6-1.3L3.8 9.8Z" />
      <path d="M8 9.8l3.2-5.3M16 9.8l-3.2-5.3" />
      <path d="M9.4 13v3.6M14.6 13v3.6" />
    </HudIcon>
  );
};

/** A paw print, for the pet shop, which will stock the cats' and dogs' things too. */
export const PetShopIcon = () => {
  return (
    <HudIcon>
      <path d="M12 12.8c-2.6 0-4.6 2.1-4.6 4.2 0 1.4 1.1 2.4 2.4 2.4.9 0 1.5-.4 2.2-.4s1.3.4 2.2.4c1.3 0 2.4-1 2.4-2.4 0-2.1-2-4.2-4.6-4.2Z" />
      <circle cx="6.6" cy="10.6" r="1.6" />
      <circle cx="10" cy="6.8" r="1.7" />
      <circle cx="14" cy="6.8" r="1.7" />
      <circle cx="17.4" cy="10.6" r="1.6" />
    </HudIcon>
  );
};

export const OptionsIcon = () => {
  return (
    <HudIcon>
      <path d="M4.5 7h9.1M17.6 7h1.9M4.5 12h2.1M10.6 12h8.9M4.5 17h6.9M15.4 17h4.1" />
      <circle cx="15.6" cy="7" r="2" />
      <circle cx="8.6" cy="12" r="2" />
      <circle cx="13.4" cy="17" r="2" />
    </HudIcon>
  );
};

export const CloseIcon = () => {
  return (
    <HudIcon>
      <path d="m6.5 6.5 11 11M17.5 6.5l-11 11" />
    </HudIcon>
  );
};

export const StopIcon = () => {
  return (
    <HudIcon>
      <rect height="10" rx="2" width="10" x="7" y="7" />
    </HudIcon>
  );
};

export const PluginIcon = () => {
  return (
    <HudIcon>
      <path d="M9 3.5v4M15 3.5v4" />
      <path d="M6.5 7.5h11v3.2a5.5 5.5 0 0 1-11 0V7.5Z" />
      <path d="M12 16.2v4.3" />
    </HudIcon>
  );
};

export const CribIcon = () => {
  return (
    <HudIcon>
      <path d="M4.5 11.5 12 5l7.5 6.5" />
      <path d="M6.5 10v9.5h11V10" />
      <path d="M10.2 19.5v-4.3h3.6v4.3" />
    </HudIcon>
  );
};

export const AccountIcon = () => {
  return (
    <HudIcon>
      <circle cx="12" cy="8.5" r="3.5" />
      <path d="M5 19.5a7 7 0 0 1 14 0" />
    </HudIcon>
  );
};

export const PeopleIcon = () => {
  return (
    <HudIcon>
      <circle cx="9" cy="9" r="3" />
      <path d="M3.5 19a5.5 5.5 0 0 1 11 0" />
      <circle cx="16.5" cy="8.5" r="2.4" />
      <path d="M16 13.6a4.6 4.6 0 0 1 4.5 4.9" />
    </HudIcon>
  );
};

/** An acorn, the crib's money: what finished tasks earn and furniture costs. */
export const AcornIcon = () => {
  return (
    <HudIcon>
      <path d="M12 5.4V3.2" />
      <path d="M4.8 10.4c0-2.9 3.2-5 7.2-5s7.2 2.1 7.2 5c0 .6-.5 1-1 1H5.8c-.5 0-1-.4-1-1Z" />
      <path d="M6.7 11.4c.4 4.7 2.5 8 5.3 9.4 2.8-1.4 4.9-4.7 5.3-9.4" />
      <path d="M9 8.3h.01M12 7.6h.01M15 8.3h.01" />
    </HudIcon>
  );
};

export const ControlsIcon = () => {
  return (
    <HudIcon>
      <rect height="11" rx="2.5" width="18" x="3" y="6.5" />
      <path d="M7 10.4h.01M10.3 10.4h.01M13.7 10.4h.01M17 10.4h.01M8.5 13.8h7" />
    </HudIcon>
  );
};

export const ModelIcon = () => {
  return (
    <HudIcon>
      <path d="M12 4.5c.6 3.9 3.6 6.9 7.5 7.5-3.9.6-6.9 3.6-7.5 7.5-.6-3.9-3.6-6.9-7.5-7.5 3.9-.6 6.9-3.6 7.5-7.5Z" />
    </HudIcon>
  );
};

export const AppearanceIcon = () => {
  return (
    <HudIcon>
      <path d="M12 4a8 8 0 1 0 0 16c1.1 0 1.8-.9 1.8-1.8 0-.5-.2-.9-.5-1.3-.3-.3-.5-.8-.5-1.2 0-1 .8-1.7 1.7-1.7h2.1A3.4 3.4 0 0 0 20 10.6C20 6.9 16.4 4 12 4Z" />
      <circle cx="7.9" cy="11.2" r="1" />
      <circle cx="10.2" cy="7.7" r="1" />
      <circle cx="14.4" cy="7.7" r="1" />
    </HudIcon>
  );
};

export const PrivacyIcon = () => {
  return (
    <HudIcon>
      <path d="M12 3.5 5.5 6v5.2c0 4.1 2.8 7.4 6.5 8.8 3.7-1.4 6.5-4.7 6.5-8.8V6L12 3.5Z" />
      <path d="m9.4 12 1.8 1.8 3.4-3.6" />
    </HudIcon>
  );
};

export const HungerIcon = () => {
  return (
    <HudIcon>
      <path d="M4.5 11.5h15a7.5 7.5 0 0 1-15 0Z" />
      <path d="M10 4.2c-1 1.1 1 2.2 0 3.4M14 4.2c-1 1.1 1 2.2 0 3.4" />
    </HudIcon>
  );
};

export const EnergyIcon = () => {
  return (
    <HudIcon>
      <path d="M13.2 3.5 6.5 13h5l-.9 7.5 6.9-9.5h-5l.7-7.5Z" />
    </HudIcon>
  );
};

/** A kite on a bowed tail: play in a meadow, and nothing like a lightbulb at 1x. */
export const FunIcon = () => {
  return (
    <HudIcon>
      <path d="M12 3.5 17.5 9.5 12 15.5 6.5 9.5Z" />
      <path d="M12 15.5c-1.6 1.1.4 2.2-1.2 3.4s-2.2.2-3.3 1.1" />
      <path d="m9.7 17.8-.9-.9M11 19.6l-.4 1.1" />
    </HudIcon>
  );
};

export const SocialIcon = () => {
  return (
    <HudIcon>
      <path d="M6 4.5h6A2.5 2.5 0 0 1 14.5 7v3a2.5 2.5 0 0 1-2.5 2.5H8.5l-3 2.5v-2.6A2.5 2.5 0 0 1 3.5 10V7A2.5 2.5 0 0 1 6 4.5Z" />
      <path d="M17.5 9.5h.5a2.5 2.5 0 0 1 2.5 2.5v2.5a2.5 2.5 0 0 1-2 2.45V19l-2.8-2.5H13a2.5 2.5 0 0 1-2.3-1.5" />
    </HudIcon>
  );
};

export const HygieneIcon = () => {
  return (
    <HudIcon>
      <path d="M12 4s-5.5 6-5.5 10a5.5 5.5 0 0 0 11 0c0-4-5.5-10-5.5-10Z" />
      <path d="M9.6 14.2a2.5 2.5 0 0 0 2.2 2.4" />
    </HudIcon>
  );
};

export const ComfortIcon = () => {
  return (
    <HudIcon>
      <path d="M6.5 11.2V8.4A2.4 2.4 0 0 1 8.9 6h6.2a2.4 2.4 0 0 1 2.4 2.4v2.8" />
      <path d="M4.4 11.4a1.7 1.7 0 0 1 3.4 0V13h8.4v-1.6a1.7 1.7 0 0 1 3.4 0v5.4H4.4Z" />
      <path d="M6.4 16.8v2M17.6 16.8v2" />
    </HudIcon>
  );
};

/** Rising chevrons, the life-sim cue for a need being topped up right now. */
export const RefillIcon = () => {
  return (
    <HudIcon>
      <path d="m7.5 12.5 4.5-4.5 4.5 4.5M7.5 17.5l4.5-4.5 4.5 4.5" />
    </HudIcon>
  );
};
