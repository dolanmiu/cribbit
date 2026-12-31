import { Button } from "@punktown/core/ui/components/button";
import { largestCrew } from "@punktown/crib";

type CrewSizeProps = {
  /** The checkout's own critter, whose crew it is. */
  readonly name: string;
  readonly crew: number;
  /** Whether any of the crew has work in hand, which a new crew would cut short. */
  readonly busy: boolean;
  readonly onCrew: (crew: number) => void;
};

/**
 * How many critters a checkout houses, as `punktown --crew` sets it in a
 * terminal: each is an agent at work at once, the rest of the crew in git
 * worktrees of the checkout. Changing it starts the crew again, so it waits
 * while any of them has work in hand.
 */
export const CrewSize = ({ name, crew, busy, onCrew }: CrewSizeProps) => {
  return (
    <span className="here-checkouts__crew">
      <Button
        aria-label={`Fewer critters in ${name}'s crew`}
        disabled={busy || crew <= 1}
        onClick={() => onCrew(crew - 1)}
        size="icon-xs"
        variant="outline"
      >
        −
      </Button>
      <span className="here-checkouts__crew-size">
        {crew === 1 ? "On its own" : `A crew of ${crew}`}
      </span>
      <Button
        aria-label={`More critters in ${name}'s crew`}
        disabled={busy || crew >= largestCrew}
        onClick={() => onCrew(crew + 1)}
        size="icon-xs"
        variant="outline"
      >
        +
      </Button>
    </span>
  );
};
