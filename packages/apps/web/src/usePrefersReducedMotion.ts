import { useSyncExternalStore } from "react";

const reducedMotion = "(prefers-reduced-motion: reduce)";

const query = (): MediaQueryList | null => {
  return typeof window.matchMedia === "function" ? window.matchMedia(reducedMotion) : null;
};

const subscribe = (onChange: () => void): (() => void) => {
  const list = query();

  list?.addEventListener("change", onChange);

  return () => list?.removeEventListener("change", onChange);
};

/**
 * Whether the person has asked their system for less motion. The meadow's CSS
 * honours it with a media query; the scene animates from script, so it asks
 * here and follows the setting as it changes.
 */
export const usePrefersReducedMotion = (): boolean => {
  return useSyncExternalStore(subscribe, () => query()?.matches ?? false);
};
