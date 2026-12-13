/**
 * A whole number from `text`, the same for everyone who reads it, so a
 * choice made from it (the dish a critter cooks, whether it'd rather a bath
 * or a shower) comes out alike on every runner and every player's screen.
 */
export const hashOf = (text: string): number => {
  let hash = 0;

  for (const char of text) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  }

  return hash;
};
