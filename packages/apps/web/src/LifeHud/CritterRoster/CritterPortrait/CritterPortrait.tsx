import type { ReactNode } from "react";

import type { CritterSpecies } from "../../../critters/critter";

const frog = (
  <>
    <ellipse cx="24" cy="50" fill="#86b57f" rx="16" ry="10" />
    <circle cx="16.5" cy="21" fill="#9fca92" r="5.6" stroke="#6e9a76" strokeWidth="1.2" />
    <circle cx="31.5" cy="21" fill="#9fca92" r="5.6" stroke="#6e9a76" strokeWidth="1.2" />
    <ellipse cx="24" cy="31" fill="#9fca92" rx="15" ry="10.5" stroke="#6e9a76" strokeWidth="1.2" />
    <circle cx="16.5" cy="20.4" fill="#fffdf2" r="3.4" />
    <circle cx="31.5" cy="20.4" fill="#fffdf2" r="3.4" />
    <circle cx="17.2" cy="21" fill="#3f5546" r="1.7" />
    <circle cx="30.8" cy="21" fill="#3f5546" r="1.7" />
    <circle cx="13.6" cy="32" fill="#e98f9a" opacity="0.55" r="2.2" />
    <circle cx="34.4" cy="32" fill="#e98f9a" opacity="0.55" r="2.2" />
    <path d="M18.4 32.4q5.6 4 11.2 0" stroke="#46604e" strokeLinecap="round" strokeWidth="1.4" />
  </>
);

const rabbit = (
  <>
    <ellipse cx="24" cy="50" fill="#ebdfc8" rx="15" ry="10" />
    <g stroke="#d4c3a8" strokeWidth="1.2">
      <ellipse cx="18.5" cy="13" fill="#f7efe0" rx="3.8" ry="9.5" transform="rotate(-10 18.5 13)" />
      <ellipse cx="29.5" cy="13" fill="#f7efe0" rx="3.8" ry="9.5" transform="rotate(10 29.5 13)" />
      <circle cx="24" cy="30" fill="#f7efe0" r="11.5" />
    </g>
    <ellipse
      cx="18.5"
      cy="13.6"
      fill="#efc0bd"
      rx="1.7"
      ry="6.2"
      transform="rotate(-10 18.5 13.6)"
    />
    <ellipse
      cx="29.5"
      cy="13.6"
      fill="#efc0bd"
      rx="1.7"
      ry="6.2"
      transform="rotate(10 29.5 13.6)"
    />
    <circle cx="19.6" cy="29" fill="#53675b" r="1.8" />
    <circle cx="28.4" cy="29" fill="#53675b" r="1.8" />
    <circle cx="16.6" cy="33" fill="#e98f9a" opacity="0.45" r="2" />
    <circle cx="31.4" cy="33" fill="#e98f9a" opacity="0.45" r="2" />
    <ellipse cx="24" cy="32.4" fill="#dd9c9b" rx="1.6" ry="1.2" />
    <path d="M22.2 34.6q1.8 1.4 3.6 0" stroke="#8a6f66" strokeLinecap="round" strokeWidth="1.1" />
  </>
);

const bear = (
  <>
    <ellipse cx="24" cy="50" fill="#b98c68" rx="16" ry="10" />
    <g fill="#c79a75" stroke="#a97c5a" strokeWidth="1.2">
      <circle cx="14.5" cy="19" r="5" />
      <circle cx="33.5" cy="19" r="5" />
      <circle cx="24" cy="30" r="12" />
    </g>
    <circle cx="14.5" cy="19" fill="#e6c4a2" r="2.4" />
    <circle cx="33.5" cy="19" fill="#e6c4a2" r="2.4" />
    <ellipse cx="24" cy="33.5" fill="#efd9bd" rx="5.6" ry="4.2" />
    <circle cx="19.2" cy="27.5" fill="#4a3d33" r="1.7" />
    <circle cx="28.8" cy="27.5" fill="#4a3d33" r="1.7" />
    <ellipse cx="24" cy="31.6" fill="#5b4a3f" rx="2" ry="1.4" />
    <path
      d="M24 33v1.3M21.9 35.1q2.1 1.3 4.2 0"
      stroke="#5b4a3f"
      strokeLinecap="round"
      strokeWidth="1.1"
    />
  </>
);

const speciesArt: Readonly<Record<CritterSpecies, ReactNode>> = { frog, rabbit, bear };

/**
 * Authored critters stand in for agent avatars so the household reads as
 * residents of the meadow, drawn in the same cel-shaded palette as the scene.
 */
export const CritterPortrait = ({ species }: { species: CritterSpecies }) => {
  return (
    <svg aria-hidden="true" className="critter-art" focusable="false" viewBox="0 0 48 48">
      {speciesArt[species]}
    </svg>
  );
};
