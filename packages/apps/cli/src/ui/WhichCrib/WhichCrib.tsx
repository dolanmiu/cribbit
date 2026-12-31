import { Box, Text } from "ink";

import type { CribListing } from "@punktown/crib/firestore";

import type { CribChoice } from "../../crib/chooseCrib";

type WhichCribProps = {
  readonly choice: Extract<CribChoice, { kind: "unsure" | "unknown" }>;
};

/** What the terminal says before listing the cribs to choose from. */
const opening = ({ kind, named }: WhichCribProps["choice"]): string => {
  if (kind === "unknown") {
    return `You're not in a town called "${named}". Your towns are:`;
  }

  return named === null
    ? "You're in more than one town. Say which to run this checkout's critter in:"
    : `More than one of your towns is called "${named}". Say which by its id:`;
};

/** What `--town` should say for `crib`: its name, or its id where another crib shares the name. */
const sayFor = (crib: CribListing, cribs: readonly CribListing[]): string => {
  return cribs.filter(({ name }) => name === crib.name).length > 1 ? crib.cribId : crib.name;
};

/**
 * Asks which crib to run, listing the person's cribs with whose each is. A
 * new checkout's critter could move into any of them, so the terminal asks
 * rather than guessing; one that already lives in a crib is run there.
 */
export const WhichCrib = ({ choice }: WhichCribProps) => {
  const { cribs } = choice;
  const [first] = cribs;

  return (
    <Box flexDirection="column">
      <Text>{opening(choice)}</Text>
      {cribs.map((crib) => (
        <Text key={crib.cribId}>
          {"  "}
          {sayFor(crib, cribs)}
          <Text dimColor>
            {"  "}
            {crib.role === "owner" ? "yours" : `${crib.ownerName}'s`}
          </Text>
        </Text>
      ))}
      <Text dimColor>For example:</Text>
      <Text color="cyan">
        {"  "}punktown --town "{sayFor(first, cribs)}"
      </Text>
    </Box>
  );
};
