import type { Push } from "./orbit";

const still: Push = { right: 0, ahead: 0, round: 0, out: 0 };

/** What each key that moves the camera does while it's held. */
const cameraKeys: Readonly<Record<string, Partial<Push>>> = {
  arrowup: { ahead: 1 },
  arrowdown: { ahead: -1 },
  arrowleft: { right: -1 },
  arrowright: { right: 1 },
  w: { ahead: 1 },
  s: { ahead: -1 },
  a: { right: -1 },
  d: { right: 1 },
  q: { round: -1 },
  e: { round: 1 },
  "+": { out: -1 },
  "=": { out: -1 },
  "-": { out: 1 },
};

/** The key as `cameraKeys` knows it, or `null` for one that doesn't move the camera. */
export const cameraKeyOf = (key: string): string | null => {
  const known = key.toLowerCase();

  return Object.hasOwn(cameraKeys, known) ? known : null;
};

/** What all the keys held at once do together, or `null` when none is. */
export const pushOf = (held: ReadonlySet<string>): Push | null => {
  if (held.size === 0) {
    return null;
  }

  return [...held]
    .map((key) => ({ ...still, ...cameraKeys[key] }))
    .reduce((sum, push) => ({
      right: sum.right + push.right,
      ahead: sum.ahead + push.ahead,
      round: sum.round + push.round,
      out: sum.out + push.out,
    }));
};
