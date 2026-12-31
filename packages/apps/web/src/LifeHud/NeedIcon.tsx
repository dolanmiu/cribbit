import type { ReactNode } from "react";

import type { NeedKind } from "@punktown/crib";

import { ComfortIcon, EnergyIcon, FunIcon, HungerIcon, HygieneIcon, SocialIcon } from "./HudIcon";

const needIcons: Readonly<Record<NeedKind, ReactNode>> = {
  hunger: <HungerIcon />,
  energy: <EnergyIcon />,
  fun: <FunIcon />,
  social: <SocialIcon />,
  hygiene: <HygieneIcon />,
  comfort: <ComfortIcon />,
};

/**
 * A need's glyph, shared by the needs card and the roster, so a need looks the
 * same in a portrait's bubble as it does beside its bar.
 */
export const NeedIcon = ({ kind }: { kind: NeedKind }) => {
  return needIcons[kind];
};
