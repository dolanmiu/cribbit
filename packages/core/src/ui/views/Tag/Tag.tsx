import type { ReactNode } from "react";

import type { Tone } from "@punktown/crib/views";

import "./tag.css";

/** A short label beside something, coloured only to tell it from its neighbours. */
export const Tag = ({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) => {
  return (
    <span className="view-tag" data-tone={tone}>
      {children}
    </span>
  );
};
