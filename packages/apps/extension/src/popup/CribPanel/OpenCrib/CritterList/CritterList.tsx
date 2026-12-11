import { useState } from "react";

import { currentTask } from "@cribbit/core/domain";
import { openQuestion, type RunningCrib } from "@cribbit/crib";
import type { PermissionAnswer } from "@cribbit/models";

import { CritterRow } from "./CritterRow/CritterRow";

type CritterListProps = {
  readonly crib: RunningCrib;
  readonly nowMs: number;
  readonly onQueue: (critterId: string, title: string) => Promise<void>;
  readonly onAnswer: (
    critterId: string,
    questionId: string,
    answer: PermissionAnswer,
  ) => Promise<void>;
};

/**
 * Every critter in the crib, in the meadow's order, so each is where it was
 * last time. One at a time opens its line for a new task, so the popup stays
 * short enough to read at a glance.
 */
export const CritterList = ({ crib, nowMs, onQueue, onAnswer }: CritterListProps) => {
  const [openId, setOpenId] = useState<string | null>(null);

  if (crib.critters.length === 0) {
    return <p className="crib-panel__note">No critters live here yet.</p>;
  }

  return (
    <ul aria-label="Critters" className="critter-list">
      {crib.critters.map((critter) => {
        const question = openQuestion(crib, critter.id, nowMs);

        return (
          <CritterRow
            critter={critter}
            key={critter.id}
            onAnswer={(answer) =>
              question === null ? Promise.resolve() : onAnswer(critter.id, question.id, answer)
            }
            onQueue={(title) => onQueue(critter.id, title)}
            onToggle={() => setOpenId((was) => (was === critter.id ? null : critter.id))}
            open={openId === critter.id}
            question={question}
            task={currentTask(crib.tasks, critter.id)}
          />
        );
      })}
    </ul>
  );
};
