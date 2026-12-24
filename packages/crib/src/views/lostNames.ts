import jsonata from "jsonata";

/** The fields a recipe reads, less any it wrote itself on the way. */
const namesIn = (recipe: string): ReadonlySet<string> => {
  const names = new Set<string>();
  const written = new Set<string>();
  const walk = (node: unknown): void => {
    if (typeof node !== "object" || node === null) {
      return;
    }

    const { type, value } = node as { readonly type?: unknown; readonly value?: unknown };

    if (typeof value === "string") {
      (type === "name" ? names : written).add(value);
    }

    Object.values(node).forEach(walk);
  };

  walk(jsonata(recipe).ast());

  return new Set([...names].filter((name) => !written.has(name)));
};

type Kept = { readonly names: Set<string>; readonly emptyLists: Set<string>; holds: boolean };

const lookThrough = (value: unknown, kept: Kept): Kept => {
  if (Array.isArray(value)) {
    kept.holds ||= value.length > 0;
    value.forEach((each) => lookThrough(each, kept));
  } else if (typeof value === "object" && value !== null) {
    for (const [name, each] of Object.entries(value)) {
      kept.names.add(name);

      if (Array.isArray(each) && each.length === 0) {
        kept.emptyLists.add(name);
      }

      lookThrough(each, kept);
    }
  }

  return kept;
};

/**
 * The fields a recipe that read nothing was after, which its services no
 * longer send: a renamed field reads as nothing at all rather than as an
 * error, and would leave a calendar looking free on a busy day. None where
 * there was simply nothing to read, as when the list it reads is empty, or
 * nothing on it is due today.
 */
export const lostNames = (
  recipe: string,
  answers: Readonly<Record<string, unknown>>,
): readonly string[] => {
  const wanted = namesIn(recipe);
  const used = Object.fromEntries(Object.entries(answers).filter(([name]) => wanted.has(name)));
  const kept = lookThrough(used, { names: new Set(), emptyLists: new Set(), holds: false });
  const isEmpty = !kept.holds || [...wanted].some((name) => kept.emptyLists.has(name));

  return isEmpty ? [] : [...wanted].filter((name) => !kept.names.has(name));
};
