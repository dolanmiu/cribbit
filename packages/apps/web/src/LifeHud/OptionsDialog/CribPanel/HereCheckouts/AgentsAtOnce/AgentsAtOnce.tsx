import { useId, useState } from "react";

import { ToggleGroup, ToggleGroupItem } from "@punktown/core/ui/components/toggle-group";

/** The limits offered, any number first; one set in a terminal is offered too. */
const offered: readonly (number | null)[] = [null, 1, 2, 3, 4, 6, 8];

const valueOf = (atOnce: number | null): string => (atOnce === null ? "any" : String(atOnce));

type AgentsAtOnceProps = {
  readonly atOnce: number | null;
  readonly onLimit: (atOnce: number | null) => Promise<void>;
};

/**
 * How many agents may work at once on this computer, across every checkout
 * this app runs and every terminal on it, which share the setting. Past it,
 * a task waits its turn.
 */
export const AgentsAtOnce = ({ atOnce, onLimit }: AgentsAtOnceProps) => {
  const labelId = useId();
  const [failed, setFailed] = useState(false);
  const choices = offered.includes(atOnce)
    ? offered
    : [null, ...[...offered.slice(1), atOnce].sort((a, b) => (a ?? 0) - (b ?? 0))];

  const choose = (value: string): void => {
    setFailed(false);
    onLimit(value === "any" ? null : Number(value)).catch(() => setFailed(true));
  };

  return (
    <div className="here-checkouts__agent">
      <span className="here-checkouts__label" id={labelId}>
        Agents at once
      </span>
      <ToggleGroup
        aria-labelledby={labelId}
        onValueChange={(value: string[]) => value[0] !== undefined && choose(value[0])}
        spacing={0}
        value={[valueOf(atOnce)]}
        variant="outline"
      >
        {choices.map((choice) => (
          <ToggleGroupItem key={valueOf(choice)} value={valueOf(choice)}>
            {choice === null ? "Any" : choice}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <p className="options-panel__note" role={failed ? "alert" : undefined}>
        {failed
          ? "That didn't save. Try again."
          : "On this computer, its terminals included. Past it, a task waits its turn."}
      </p>
    </div>
  );
};
