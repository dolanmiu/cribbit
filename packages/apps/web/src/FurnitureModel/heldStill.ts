import { createContext } from "react";

/**
 * Whether the furniture holds its moving parts still, for people who ask for
 * less motion: a television's cartoon, or balls rolling on a pool table. The
 * meadow sets it, so a piece needn't be told through every model's props.
 */
export const HeldStill = createContext(false);
