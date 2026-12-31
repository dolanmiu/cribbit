import { useState } from "react";

import { currentTask } from "@punktown/core/domain";
import type { TaskAsks } from "@punktown/core/ui/critters/TaskForm";
import {
  isTeamAtWork,
  mergesWhenAccepted,
  openQuestion,
  type QueuedTask,
  type RunningCrib,
  workToReview,
} from "@punktown/crib";
import type { PermissionAnswer, ReviewVerdict } from "@punktown/models";

import { CritterRow } from "./CritterRow/CritterRow";

type CritterListProps = {
  readonly crib: RunningCrib;
  readonly nowMs: number;
  readonly onQueue: (critterId: string, title: string, asks: TaskAsks) => Promise<void>;
  readonly onAnswer: (
    critterId: string,
    questionId: string,
    answer: PermissionAnswer,
  ) => Promise<void>;
  readonly onReview: (
    task: QueuedTask,
    verdict: ReviewVerdict,
    followUp: string | null,
  ) => Promise<void>;
};

/**
 * Every critter in the crib, in the meadow's order, so each is where it was
 * last time, each with what it asks and the earliest of its finished work
 * waiting to be looked over. One at a time opens its line for a new task, so the popup stays
 * short enough to read at a glance.
 */
export const CritterList = ({ crib, nowMs, onQueue, onAnswer, onReview }: CritterListProps) => {
  const [openId, setOpenId] = useState<string | null>(null);

  if (crib.critters.length === 0) {
    return <p className="crib-panel__note">No critters live here yet.</p>;
  }

  return (
    <ul aria-label="Critters" className="critter-list">
      {crib.critters.map((critter) => {
        const question = openQuestion(crib, critter.id, nowMs);
        const [looking, ...afterwards] = workToReview(crib.tasks, critter.id);

        return (
          <CritterRow
            critter={critter}
            key={critter.id}
            onAnswer={(answer) =>
              question === null ? Promise.resolve() : onAnswer(critter.id, question.id, answer)
            }
            onQueue={(title, asks) => onQueue(critter.id, title, asks)}
            onReview={(verdict, followUp) =>
              looking === undefined ? Promise.resolve() : onReview(looking, verdict, followUp)
            }
            onToggle={() => setOpenId((was) => (was === critter.id ? null : critter.id))}
            open={openId === critter.id}
            question={question}
            review={
              looking === undefined
                ? null
                : {
                    task: looking,
                    more: afterwards.length,
                    merges: mergesWhenAccepted(crib, looking),
                  }
            }
            task={currentTask(crib.tasks, critter.id)}
            teamAtWork={isTeamAtWork(critter.id, crib)}
          />
        );
      })}
    </ul>
  );
};
