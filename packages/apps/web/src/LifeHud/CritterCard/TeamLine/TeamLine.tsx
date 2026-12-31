import { Button } from "@punktown/core/ui/components/button";
import { managersOf, teamOf } from "@punktown/crib";

import type { InhabitedCrib } from "../../../crib/cribSnapshot";
import type { Critter } from "../../../critters/critter";

type TeamLineProps = {
  readonly critter: Critter;
  readonly crib: Pick<InhabitedCrib, "critters" | "hires">;
  /** Opens the org chart, where the critter is picked already. */
  readonly onOpen: () => void;
};

const listed = new Intl.ListFormat("en-GB", { type: "conjunction" });

/**
 * Who a critter manages and works for, in a line under who it is, so whoever
 * gives it work knows whether it has anyone to share it with. One on its own
 * has no line: the tray's button is the way to find it a team.
 */
export const TeamLine = ({ critter, crib, onOpen }: TeamLineProps) => {
  const named = (ids: readonly string[]): string =>
    listed.format(crib.critters.filter(({ id }) => ids.includes(id)).map(({ name }) => name));
  const team = named(teamOf(crib.hires, critter.id).map(({ hired }) => hired));
  const managers = named(managersOf(crib.hires, critter.id).map(({ manager }) => manager));
  const words = [
    team === "" ? null : `Manages ${team}.`,
    managers === "" ? null : `Works for ${managers}.`,
  ].filter((part) => part !== null);

  if (words.length === 0) {
    return null;
  }

  return (
    <div className="brief-line">
      <p className="brief-line__words">{words.join(" ")}</p>
      <Button
        aria-label={`See who ${critter.name} works with`}
        className="brief-line__open"
        onClick={onOpen}
        variant="outline"
      >
        See
      </Button>
    </div>
  );
};
