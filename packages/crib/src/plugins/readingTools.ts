/** What a plugin says of one of its tools, as far as telling what it does goes. */
export type ListedTool = {
  readonly name: string;
  readonly annotations?: {
    readonly readOnlyHint?: boolean;
    readonly destructiveHint?: boolean;
  };
};

/** How the name of a tool that only reads starts, where its plugin doesn't say. */
const readingWords = new Set(
  "count describe fetch find get list lookup query read retrieve search show view".split(" "),
);

/** Words that join a second job on to a first, as in `get_or_create_page`. */
const joiningWords = new Set(["and", "or", "then"]);

const wordsOf = (name: string): string[] => {
  return name
    .replace(/([a-z\d])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .split(/[^a-z\d]+/)
    .filter((word) => word !== "");
};

/**
 * Whether a tool only reads, so a view may call it every few minutes with
 * nobody watching. A plugin that says so is believed; one that says nothing
 * is judged by the tool's name, past any words of the plugin's own
 * (`notion-search`), and doubted wherever that leaves room to.
 */
export const onlyReads = (plugin: string, { name, annotations }: ListedTool): boolean => {
  if (annotations?.readOnlyHint !== undefined) {
    return annotations.readOnlyHint;
  }

  if (annotations?.destructiveHint === true) {
    return false;
  }

  const own = new Set(wordsOf(plugin));
  const words = wordsOf(name);
  const [first] = words.filter((word) => !own.has(word));

  return readingWords.has(first) && !words.some((word) => joiningWords.has(word));
};
