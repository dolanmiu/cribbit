import { useId, useState } from "react";

import { ToggleGroup, ToggleGroupItem } from "@punktown/core/ui/components/toggle-group";
import { durationOf } from "@punktown/crib";
import { taskLimitChoices } from "@punktown/models";

import type { CribSnapshot } from "../../../../crib/cribSnapshot";

type Choice = { readonly value: string; readonly minutes: number | null; readonly label: string };

const choices: readonly Choice[] = [
  { value: "none", minutes: null, label: "No limit" },
  ...taskLimitChoices.map((minutes) => ({
    value: String(minutes),
    minutes,
    label: minutes < 60 ? `${minutes} min` : `${minutes / 60} hour${minutes === 60 ? "" : "s"}`,
  })),
];

type TaskLimitProps = {
  readonly crib: CribSnapshot;
  readonly isOwner: boolean;
  readonly setTaskLimit: (minutes: number | null) => Promise<void>;
};

/**
 * The owner limits how long a task may run before its runner stops it, so
 * an agent that loops, or waits on something it can't show, doesn't hold its
 * critter all day. Everyone sees the limit, since it stops their critters'
 * work too. The choice shows the crib as stored, so it moves when the write
 * comes back, for every player at once.
 */
export const TaskLimit = ({ crib, isOwner, setTaskLimit }: TaskLimitProps) => {
  const headingId = useId();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const limit = crib.taskLimitMinutes;

  const choose = (value: readonly string[]): void => {
    const choice = choices.find((each) => each.value === value[0]);

    // Pressing the chosen limit again would leave none chosen.
    if (choice === undefined || choice.minutes === limit) {
      return;
    }

    setSaving(true);
    setFailed(false);
    setTaskLimit(choice.minutes)
      .catch(() => setFailed(true))
      .finally(() => setSaving(false));
  };

  return (
    <section aria-labelledby={headingId} className="crib-panel__limit">
      <h4 className="crib-panel__heading" id={headingId}>
        How long a task may run
      </h4>
      <ToggleGroup
        aria-labelledby={headingId}
        className="crib-panel__limits"
        disabled={!isOwner || saving}
        onValueChange={choose}
        value={[limit === null ? "none" : String(limit)]}
        variant="outline"
      >
        {choices.map((choice) => (
          <ToggleGroupItem key={choice.value} value={choice.value}>
            {choice.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <p className="options-panel__note">
        {limit === null
          ? "A task runs until its agent finishes, or someone stops it."
          : `A task still running after ${durationOf(limit)} stops, and fails saying why. Time its agent spends waiting on someone's answer doesn't count.`}
      </p>
      {!isOwner && <p className="options-panel__note">Only the crib's owner can change this.</p>}
      {failed && (
        <p className="options-panel__note" role="alert">
          Couldn't change how long a task may run. Try again.
        </p>
      )}
    </section>
  );
};
