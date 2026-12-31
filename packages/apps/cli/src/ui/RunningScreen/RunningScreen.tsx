import { Box, Text, useInput, useStdin } from "ink";
import { useEffect, useReducer } from "react";

import { isLive, partsAwaited } from "@punktown/crib";
import type { PermissionAnswer } from "@punktown/crib/agents";

import type { Steered, Steering, TerminalStep } from "../../terminalSession";
import { CheckoutCritter } from "../CheckoutCritter/CheckoutCritter";
import { doingOf } from "../doingOf";
import { type AtWork, noticeOf, steer, steeredOf, steeringStart } from "./steering";
import { SteeringLine } from "./SteeringLine/SteeringLine";
import { type SharedJob, WorkPanel } from "./WorkPanel/WorkPanel";

type Running = Extract<TerminalStep, { kind: "running" }>;

/** How many computers are running the crib, this terminal among them. */
const runnersLine = ({ crib }: Running): string => {
  const live = crib.runners.filter((runner) => isLive(runner, Date.now())).length;

  return live === 1
    ? "1 computer is running your town."
    : `${live} computers are running your town.`;
};

/** A crewmate's name, as the crib now has it. */
const critterName = ({ crib, checkout }: Running, critterId: string): string => {
  return crib.critters.find(({ id }) => id === critterId)?.name ?? checkout.name;
};

/** What a crewmate is doing in the meadow, in words. */
const critterDoing = ({ crib }: Running, critterId: string): string | null => {
  const critter = crib.critters.find(({ id }) => id === critterId);

  return critter === undefined ? null : doingOf(crib, critter, Date.now());
};

const listed = new Intl.ListFormat("en-GB", { type: "conjunction" });

/** The jobs a crewmate has shared out among its team, with who still has parts of each. */
const sharedOut = ({ crib }: Running, critter: string): SharedJob[] =>
  crib.tasks
    .filter(({ critterId, state }) => critterId === critter && state === "queued")
    .flatMap(({ id, title }) => {
      const parts = partsAwaited(id, crib);
      const names = crib.critters
        .filter((other) => parts.some(({ critterId }) => critterId === other.id))
        .map(({ name }) => name);

      return parts.length === 0
        ? []
        : [{ id, title, waitsFor: names.length === 0 ? "its team" : listed.format(names) }];
    });

/** How many of a crewmate's tasks wait behind the one under way, besides those with its team. */
const waiting = (step: Running, critter: string): number => {
  const shared = sharedOut(step, critter);

  return step.crib.tasks.filter(
    ({ id, critterId, state }) =>
      critterId === critter && state === "queued" && !shared.some((job) => job.id === id),
  ).length;
};

/**
 * The crewmate whose question the keys answer: the first of the crew that
 * asks. The rest wait their turn here, and can be answered in the meadow.
 */
const answeredHere = ({ crew }: Running): string | null => {
  return crew.find(({ work }) => work.question !== null)?.critterId ?? null;
};

/** The crewmates with a task under way, which the keys can steer. */
const atWorkIn = (step: Running): AtWork[] =>
  step.crew.flatMap(({ critterId, work }) =>
    work.task === null
      ? []
      : [{ critterId, name: critterName(step, critterId), title: work.task.title }],
  );

type RunningScreenProps = {
  step: Running;
  onAnswer: (critterId: string, answer: PermissionAnswer) => void;
  onSteer: (critterId: string, steering: Steering) => Promise<Steered>;
};

/**
 * The checkout's crew at work: each crewmate's work, the question one of
 * them is asking, and keys to tell the agent at work something or stop its
 * task, as anyone can from the meadow. While a message is being typed, or a
 * stop confirmed, the keys are steering's alone, so a `y` typed in a message
 * never answers a question.
 */
export const RunningScreen = ({ step, onAnswer, onSteer }: RunningScreenProps) => {
  const { isRawModeSupported } = useStdin();
  const [steering, dispatch] = useReducer(steer, steeringStart);
  const atWork = atWorkIn(step);
  const steered = steeredOf(steering, atWork);
  const { sending } = steering;

  useInput((input, key) => dispatch({ kind: "key", input, key, atWork }), {
    isActive: isRawModeSupported,
  });
  useEffect(() => {
    if (sending === null) {
      return;
    }

    const name = critterName(step, sending.critterId);

    onSteer(sending.critterId, sending.steering).then(
      (steered) => dispatch({ kind: "steered", notice: noticeOf(name, sending.steering, steered) }),
      (error: unknown) =>
        dispatch({
          kind: "steered",
          notice: `That didn't reach the town: ${error instanceof Error ? error.message : error}`,
        }),
    );
    // Sent once for each time something is on its way, whatever else changes.
  }, [sending]);

  return (
    <Box flexDirection="column" gap={1}>
      <Text dimColor>Signed in as {step.account.displayName}</Text>
      <CheckoutCritter checkout={step.checkout} crib={step.crib} runnerId={step.runnerId} />
      {step.crew.map(({ critterId, work }) => (
        <WorkPanel
          answersHere={critterId === answeredHere(step)}
          critterName={critterName(step, critterId)}
          doing={critterDoing(step, critterId)}
          key={critterId}
          listening={steering.mode === "keys"}
          named={step.crew.length > 1}
          onAnswer={(answer) => onAnswer(critterId, answer)}
          sharedOut={sharedOut(step, critterId)}
          waiting={waiting(step, critterId)}
          work={work}
        />
      ))}
      {isRawModeSupported ? (
        <SteeringLine more={atWork.length > 1} state={steering} steered={steered} />
      ) : null}
      <Box flexDirection="column">
        <Text dimColor>{runnersLine(step)}</Text>
        <Text dimColor>
          Press Ctrl+C to leave. Your critter waits here until you're back, and any task under way
          stops.
        </Text>
      </Box>
    </Box>
  );
};
