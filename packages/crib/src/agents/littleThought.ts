import type { SessionConfigOption } from "@agentclientprotocol/sdk";

/** What agents call thinking as little as they usefully can, the best fit first. */
const little: readonly string[] = ["low", "minimal"];

/** A choice of how hard an agent thinks, as it's asked for. */
export type ThoughtLevel = { readonly configId: string; readonly value: string };

/**
 * How to have an agent think only a little, where it offers a say in it and
 * isn't already: deciding what to do with a spare moment, or what to say to a
 * neighbour, isn't worth the tokens a hard task is. It lasts as long as the
 * session, so the person's own setting stays as it is.
 */
export const littleThought = (
  options: readonly SessionConfigOption[] | null | undefined,
): ThoughtLevel | null => {
  const option = options?.find(({ category }) => category === "thought_level");

  if (option === undefined || option.type !== "select") {
    return null;
  }

  const values = option.options.flatMap((each) =>
    "options" in each ? each.options.map(({ value }) => value) : [each.value],
  );
  const value = little.find((level) => values.includes(level));

  return value === undefined || value === option.currentValue
    ? null
    : { configId: option.id, value };
};
