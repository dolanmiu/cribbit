import { useId, useState } from "react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@punktown/core/ui/components/tabs";
import { QuestionPrompt } from "@punktown/core/ui/critters/QuestionPrompt";
import { ReviewPrompt } from "@punktown/core/ui/critters/ReviewPrompt";
import type { TaskAsks } from "@punktown/core/ui/critters/TaskForm";
import {
  mergesWhenAccepted,
  openQuestion,
  type QueuedTask,
  type ScheduleEdit,
  spendWords,
  workToReview,
} from "@punktown/crib";
import type { NewBrief } from "@punktown/crib/firestore";
import type { PermissionAnswer, ReviewVerdict } from "@punktown/models";

import { useSignedIn } from "../../account/AccountContext";
import type { InhabitedCrib } from "../../crib/cribSnapshot";
import { whereCrittersRun } from "../../crib/runner/whereCrittersRun";
import type { Critter } from "../../critters/critter";
import { KeepsakeItem } from "../KeepsakeItem/KeepsakeItem";
import { BriefLine } from "./BriefLine/BriefLine";
import { ConsultNote } from "./ConsultNote/ConsultNote";
import { FreeWillPanel } from "./FreeWillPanel/FreeWillPanel";
import { MemoryPanel } from "./MemoryPanel/MemoryPanel";
import { NeedsPanel } from "./NeedsPanel/NeedsPanel";
import { QuietNotice } from "./QuietNotice/QuietNotice";
import { SchedulePanel } from "./SchedulePanel/SchedulePanel";
import { taskList } from "./TasksPanel/taskList";
import { TasksPanel } from "./TasksPanel/TasksPanel";
import { TeamLine } from "./TeamLine/TeamLine";

import "../hudCard.css";
import "./critterCard.css";

type CritterView = "needs" | "tasks" | "schedule" | "memory";

type CritterCardProps = {
  critter: Critter;
  crib: InhabitedCrib;
  onQueue: (critterId: string, title: string, asks: TaskAsks) => Promise<void>;
  onWithdraw: (taskId: string) => void;
  onTell: (taskId: string, text: string) => Promise<boolean>;
  onStop: (taskId: string) => void;
  onUndo: (taskId: string) => void;
  onAnswer: (critterId: string, questionId: string, answer: PermissionAnswer) => Promise<void>;
  onReview: (taskId: string, verdict: ReviewVerdict, followUp: string | null) => Promise<void>;
  onBrief: (critterId: string, brief: NewBrief) => Promise<void>;
  onSchedule: (critterId: string, edit: ScheduleEdit) => Promise<void>;
  onFreeWill: (critterId: string, dailyLimit: number) => Promise<void>;
  onMemory: (critterId: string, text: string) => Promise<void>;
  /** Opens the org chart, to see who the critter works with. */
  onTeam: () => void;
};

/** Where a critter's agent runs, or `null` when it has none: only a checkout's critters do. */
const agentPlace = (crib: InhabitedCrib, critterId: string, uid: string): string | null => {
  const home = crib.critters.find(({ id }) => id === critterId)?.home ?? null;

  return home === null
    ? null
    : (whereCrittersRun(crib, uid, Date.now()).find(({ id }) => id === critterId)?.place ?? null);
};

/** What finished work left in the world, listed under what its agent said. */
const keepsakesOf = (crib: InhabitedCrib, task: QueuedTask) => {
  const left = crib.keepsakes.filter(({ taskId }) => taskId === task.id);

  return left.length === 0 ? undefined : (
    <ul aria-label="Keepsakes" className="keepsake-list">
      {left.map((keepsake) => (
        <KeepsakeItem key={keepsake.id} keepsake={keepsake} />
      ))}
    </ul>
  );
};

/**
 * The selected critter, raised out of the tray while Live is the mode, as the
 * build palette is in Build: its needs, its tasks and a line to add one, or
 * when it works, a line to say so, and what it does with the rest of its time,
 * or what it remembers.
 * The view stays put as the selection moves, so a player can go down the
 * household handing out work. Whatever its agent waits on someone to allow
 * sits above both, so it is answered whichever view is up, and then the
 * earliest of its finished work nobody has looked over yet, one at a time.
 * An agent gone quiet at work is said there too, with a way to stop it. Who
 * the critter is heads the card, since it's what its agent goes by, with who it
 * works with. What it
 * last asked another critter, or was asked, comes after whatever waits on you.
 */
export const CritterCard = ({
  critter,
  crib,
  onQueue,
  onWithdraw,
  onTell,
  onStop,
  onUndo,
  onAnswer,
  onReview,
  onBrief,
  onSchedule,
  onFreeWill,
  onMemory,
  onTeam,
}: CritterCardProps) => {
  const titleId = useId();
  const { account } = useSignedIn();
  const [view, setView] = useState<CritterView>("needs");
  const tasks = taskList(crib.tasks, critter.id, crib.critters);
  const question = openQuestion(crib, critter.id, Date.now());
  const [looking, ...afterwards] = workToReview(crib.tasks, critter.id);
  const { inHand } = tasks;

  return (
    <section aria-labelledby={titleId} className="hud-card critter-card">
      <Tabs
        className="critter-card__tabs"
        onValueChange={(value: CritterView) => setView(value)}
        value={view}
      >
        <header className="critter-card__header">
          {/* The switch beside it shows which view is up, so only its label says so again. */}
          <h2 aria-label={`${critter.name}'s ${view}`} className="critter-card__title" id={titleId}>
            {critter.name}
          </h2>
          <TabsList aria-label="Show" className="hud-segments critter-card__views">
            <TabsTrigger className="hud-segment critter-card__view" value="needs">
              Needs
            </TabsTrigger>
            <TabsTrigger
              aria-label={tasks.open === 0 ? "Tasks" : `Tasks, ${tasks.open} open`}
              className="hud-segment critter-card__view"
              value="tasks"
            >
              Tasks
              {tasks.open > 0 && (
                <span aria-hidden="true" className="critter-card__count">
                  {tasks.open}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger className="hud-segment critter-card__view" value="schedule">
              Schedule
            </TabsTrigger>
            <TabsTrigger className="hud-segment critter-card__view" value="memory">
              Memory
            </TabsTrigger>
          </TabsList>
        </header>

        <BriefLine crib={crib} critter={critter} key={critter.id} onBrief={onBrief} />
        <TeamLine crib={crib} critter={critter} onOpen={onTeam} />

        {question !== null && (
          <QuestionPrompt
            critterName={critter.name}
            key={question.id}
            onAnswer={(answer) => onAnswer(critter.id, question.id, answer)}
            question={question}
          />
        )}

        {critter.status === "working" && critter.quietSinceMs !== null && inHand !== null && (
          <QuietNotice
            critterName={critter.name}
            onStop={() => onStop(inHand)}
            quietSinceMs={critter.quietSinceMs}
          />
        )}

        {looking !== undefined && (
          <ReviewPrompt
            critterName={critter.name}
            keepsakes={keepsakesOf(crib, looking)}
            key={looking.id}
            more={afterwards.length}
            onReview={(verdict, followUp) => onReview(looking.id, verdict, followUp)}
            task={{
              title: looking.title,
              finished: looking.state === "done",
              report: looking.report ?? "",
              spent: looking.spent === null ? null : spendWords(looking.spent),
              merges: mergesWhenAccepted(crib, looking),
            }}
          />
        )}

        <ConsultNote crib={crib} critterId={critter.id} />

        <TabsContent className="critter-card__panel" value="needs">
          <NeedsPanel critter={critter} />
        </TabsContent>
        <TabsContent className="critter-card__panel" keepMounted value="tasks">
          <TasksPanel
            critter={critter}
            list={tasks}
            onQueue={(title, asks) => onQueue(critter.id, title, asks)}
            onStop={onStop}
            onTell={onTell}
            onUndo={onUndo}
            onWithdraw={onWithdraw}
            place={agentPlace(crib, critter.id, account.uid)}
          />
        </TabsContent>
        <TabsContent className="critter-card__panel" value="schedule">
          <SchedulePanel
            crib={crib}
            critter={critter}
            key={critter.id}
            onEdit={(edit) => onSchedule(critter.id, edit)}
          />
          <FreeWillPanel
            crib={crib}
            critter={critter}
            key={`${critter.id} free will`}
            onLimit={(dailyLimit) => onFreeWill(critter.id, dailyLimit)}
          />
        </TabsContent>
        <TabsContent className="critter-card__panel" value="memory">
          <MemoryPanel
            crib={crib}
            critter={critter}
            key={critter.id}
            onWrite={(text) => onMemory(critter.id, text)}
          />
        </TabsContent>
      </Tabs>
    </section>
  );
};
