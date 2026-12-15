import { Box, Text } from "ink";
import type { ReactNode } from "react";

import { isLive } from "@cribbit/crib";
import type { PermissionAnswer } from "@cribbit/crib/agents";

import type { TerminalStep } from "../terminalSession";
import { CheckoutCritter } from "./CheckoutCritter/CheckoutCritter";
import { WhichCrib } from "./WhichCrib/WhichCrib";
import { WorkPanel } from "./WorkPanel/WorkPanel";

type StepOf<Kind extends TerminalStep["kind"]> = Extract<TerminalStep, { kind: Kind }>;

/** How many computers are running the crib, this terminal among them. */
const runnersLine = ({ crib }: StepOf<"running">): string => {
  const live = crib.runners.filter((runner) => isLive(runner, Date.now())).length;

  return live === 1
    ? "1 computer is running your crib."
    : `${live} computers are running your crib.`;
};

/** A crewmate's name, as the crib now has it. */
const critterName = ({ crib, checkout }: StepOf<"running">, critterId: string): string => {
  return crib.critters.find(({ id }) => id === critterId)?.name ?? checkout.name;
};

/** How many of a crewmate's tasks wait behind the one under way. */
const waiting = ({ crib }: StepOf<"running">, critter: string): number => {
  return crib.tasks.filter(({ critterId, state }) => critterId === critter && state === "queued")
    .length;
};

/**
 * The crewmate whose question the keys answer: the first of the crew that
 * asks. The rest wait their turn here, and can be answered in the meadow.
 */
const answeredHere = ({ crew }: StepOf<"running">): string | null => {
  return crew.find(({ work }) => work.question !== null)?.critterId ?? null;
};

type Answer = (critterId: string, answer: PermissionAnswer) => void;

/** What the terminal shows at each step. */
const screens: {
  [Kind in TerminalStep["kind"]]: (step: StepOf<Kind>, onAnswer: Answer) => ReactNode;
} = {
  starting: () => <Text dimColor>Opening the meadow…</Text>,
  signingIn: ({ url }) => (
    <Box flexDirection="column">
      <Text>Sign in through your browser to connect this terminal.</Text>
      <Text dimColor>If it didn't open, go to:</Text>
      <Text color="cyan">{url}</Text>
    </Box>
  ),
  noCrib: ({ webUrl }) => (
    <Box flexDirection="column">
      <Text>You don't have a crib yet. Open Cribbit to make one, then run cribbit again:</Text>
      <Text color="cyan">{webUrl}</Text>
    </Box>
  ),
  whichCrib: ({ choice }) => <WhichCrib choice={choice} />,
  running: (step, onAnswer) => (
    <Box flexDirection="column" gap={1}>
      <Text dimColor>Signed in as {step.account.displayName}</Text>
      <CheckoutCritter checkout={step.checkout} crib={step.crib} runnerId={step.runnerId} />
      {step.crew.map(({ critterId, work }) => (
        <WorkPanel
          answersHere={critterId === answeredHere(step)}
          critterName={critterName(step, critterId)}
          key={critterId}
          named={step.crew.length > 1}
          onAnswer={(answer) => onAnswer(critterId, answer)}
          waiting={waiting(step, critterId)}
          work={work}
        />
      ))}
      <Box flexDirection="column">
        <Text dimColor>{runnersLine(step)}</Text>
        <Text dimColor>
          Press Ctrl+C to leave. Your critter waits here until you're back, and any task under way
          stops.
        </Text>
      </Box>
    </Box>
  ),
  failed: ({ message }) => <Text color="red">Something went wrong: {message}</Text>,
};

/**
 * Everything the terminal app shows, drawn from where it has got to. It holds
 * no state of its own: the session hands it each new step.
 */
export const TerminalScreen = ({
  step,
  onAnswer = () => {},
}: {
  step: TerminalStep;
  /** Answers the question a crewmate's agent is waiting on. */
  onAnswer?: Answer;
}) => {
  const screen = screens[step.kind] as (step: TerminalStep, onAnswer: Answer) => ReactNode;

  return <Box paddingX={1}>{screen(step, onAnswer)}</Box>;
};
