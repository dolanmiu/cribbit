import { type BlockData, blockData, type BlockKind } from "./blockData";
import type { BlockReading } from "./readView";
import { type ViewSpec, viewSpec } from "./viewSpec";

const parsed = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

/** A stored recipe, checked, or `null` for one this build of PunkTown can't read. */
export const specFrom = (recipe: string): ViewSpec | null => {
  return viewSpec.safeParse(parsed(recipe)).data ?? null;
};

/** A stored page of a chat, checked, or `null` for one that isn't. */
export const chatPageFrom = (text: string): BlockData<"chat"> | null => {
  return blockData.chat.safeParse(parsed(text)).data ?? null;
};

/**
 * A stored reading, checked before it's drawn: it came from somebody else's
 * computer, perhaps one on another version of PunkTown. `null` if any of it
 * isn't what its component draws.
 */
export const blocksFrom = (text: string): readonly BlockReading[] | null => {
  const given = parsed(text);

  if (!Array.isArray(given)) {
    return null;
  }

  const blocks = (given as readonly { readonly kind?: BlockKind; readonly data?: unknown }[]).map(
    (block) => {
      const kind = block?.kind;
      const checked =
        kind !== undefined && Object.hasOwn(blockData, kind)
          ? blockData[kind].safeParse(block.data)
          : undefined;

      return checked?.success ? ({ kind, data: checked.data } as BlockReading) : null;
    },
  );

  return blocks.every((block) => block !== null) ? blocks : null;
};
