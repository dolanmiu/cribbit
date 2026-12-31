import { useEffect, useRef, useState } from "react";

import type { HomePlan } from "@punktown/crib/ground";

import { createBuildSounds } from "./buildSounds";
import { soundsBetween } from "./soundsBetween";

const mutedKey = "punktown:quiet-building";

/** Whether this browser was left with building quiet; it isn't if the browser won't say. */
const wasMuted = (): boolean => {
  try {
    return window.localStorage.getItem(mutedKey) === "yes";
  } catch {
    return false;
  }
};

const rememberMuted = (muted: boolean): void => {
  try {
    if (muted) {
      window.localStorage.setItem(mutedKey, "yes");
    } else {
      window.localStorage.removeItem(mutedKey);
    }
  } catch {
    // Private browsing may refuse, and then it only lasts until the page goes.
  }
};

/** Whether building makes a sound, and the switch for it. */
export type SoundSwitch = { readonly on: boolean; readonly toggle: () => void };

/**
 * A pop for every block that lands and a splash for new land, while building.
 * They follow what shows rather than what was clicked, so a stroke sounds as
 * it's drawn, and so does undoing it.
 */
export const useBuildSounds = (active: boolean, shown: HomePlan): SoundSwitch => {
  const [muted, setMuted] = useState(wasMuted);
  const [play] = useState(createBuildSounds);
  const last = useRef(shown);

  useEffect(() => {
    if (active && !muted) {
      play(soundsBetween(last.current, shown));
    }

    last.current = shown;
  }, [active, muted, play, shown]);

  return {
    on: !muted,
    toggle: () => {
      rememberMuted(!muted);
      setMuted(!muted);
    },
  };
};
