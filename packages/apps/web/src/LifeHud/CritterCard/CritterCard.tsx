import { useId, useState } from "react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@cribbit/core/ui/components/tabs";
import type { PermissionAnswer } from "@cribbit/models";

import { useSignedIn } from "../../account/AccountContext";
import type { InhabitedCrib } from "../../crib/cribSnapshot";
import { whereCrittersRun } from "../../crib/runner/whereCrittersRun";
import type { Critter } from "../../critters/critter";
import { NeedsPanel } from "./NeedsPanel/NeedsPanel";
import { openQuestion } from "./QuestionPrompt/openQuestion";
import { QuestionPrompt } from "./QuestionPrompt/QuestionPrompt";
import { taskList } from "./TasksPanel/taskList";
import { TasksPanel } from "./TasksPanel/TasksPanel";

import "../hudCard.css";
import "./critterCard.css";

type CritterView = "needs" | "tasks";

type CritterCardProps = {
  critter: Critter;
  crib: InhabitedCrib;
  onQueue: (critterId: string, title: string) => Promise<void>;
  onWithdraw: (taskId: string) => void;
  onAnswer: (critterId: string, questionId: string, answer: PermissionAnswer) => Promise<void>;
};

/** Where a critter's agent runs, or `null` when it has none: only a checkout's critters do. */
const agentPlace = (crib: InhabitedCrib, critterId: string, uid: string): string | null => {
  const home = crib.critters.find(({ id }) => id === critterId)?.home ?? null;

  return home === null
    ? null
    : (whereCrittersRun(crib, uid, Date.now()).find(({ id }) => id === critterId)?.place ?? null);
};

/**
 * The selected critter, raised out of the tray while Live is the mode, as the
 * build palette is in Build: its needs, or its tasks and a line to add one.
 * The view stays put as the selection moves, so a player can go down the
 * household handing out work. Whatever its agent waits on someone to allow
 * sits above both, so it is answered whichever view is up.
 */
export const CritterCard = ({ critter, crib, onQueue, onWithdraw, onAnswer }: CritterCardProps) => {
  const titleId = useId();
  const { account } = useSignedIn();
  const [view, setView] = useState<CritterView>("needs");
  const tasks = taskList(crib.tasks, critter.id);
  const question = openQuestion(crib, critter.id, Date.now());

  return (
    <section aria-labelledby={titleId} className="hud-card critter-card">
      <Tabs
        className="critter-card__tabs"
        onValueChange={(value: CritterView) => setView(value)}
        value={view}
      >
        <header className="critter-card__header">
          <h2 className="critter-card__title" id={titleId}>
            {`${critter.name}'s ${view}`}
          </h2>
          <TabsList aria-label="Show" className="critter-card__views">
            <TabsTrigger className="critter-card__view" value="needs">
              Needs
            </TabsTrigger>
            <TabsTrigger
              aria-label={tasks.open === 0 ? "Tasks" : `Tasks, ${tasks.open} open`}
              className="critter-card__view"
              value="tasks"
            >
              Tasks
              {tasks.open > 0 && (
                <span aria-hidden="true" className="critter-card__count">
                  {tasks.open}
                </span>
              )}
            </TabsTrigger>
          </TabsList>
        </header>

        {question !== null && (
          <QuestionPrompt
            critterName={critter.name}
            key={question.id}
            onAnswer={(answer) => onAnswer(critter.id, question.id, answer)}
            question={question}
          />
        )}

        <TabsContent className="critter-card__panel" value="needs">
          <NeedsPanel critter={critter} />
        </TabsContent>
        <TabsContent className="critter-card__panel" keepMounted value="tasks">
          <TasksPanel
            critter={critter}
            list={tasks}
            onQueue={(title) => onQueue(critter.id, title)}
            onWithdraw={onWithdraw}
            place={agentPlace(crib, critter.id, account.uid)}
          />
        </TabsContent>
      </Tabs>
    </section>
  );
};
