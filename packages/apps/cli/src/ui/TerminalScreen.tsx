import { Box, Text } from "ink";
import type { ReactNode } from "react";

import type { PermissionAnswer } from "@punktown/crib/agents";

import type { Steered, Steering, TerminalStep } from "../terminalSession";
import { RunningScreen } from "./RunningScreen/RunningScreen";
import { WhichCrib } from "./WhichCrib/WhichCrib";

type StepOf<Kind extends TerminalStep["kind"]> = Extract<TerminalStep, { kind: Kind }>;

type Answer = (critterId: string, answer: PermissionAnswer) => void;
type Steer = (critterId: string, steering: Steering) => Promise<Steered>;

/** What the terminal shows at each step. */
const screens: {
  [Kind in TerminalStep["kind"]]: (
    step: StepOf<Kind>,
    onAnswer: Answer,
    onSteer: Steer,
  ) => ReactNode;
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
      <Text>You don't have a crib yet. Open PunkTown to make one, then run punktown again:</Text>
      <Text color="cyan">{webUrl}</Text>
    </Box>
  ),
  whichCrib: ({ choice }) => <WhichCrib choice={choice} />,
  running: (step, onAnswer, onSteer) => (
    <RunningScreen onAnswer={onAnswer} onSteer={onSteer} step={step} />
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
  onSteer = async () => "over",
}: {
  step: TerminalStep;
  /** Answers the question a crewmate's agent is waiting on. */
  onAnswer?: Answer;
  /** Tells a crewmate's agent something, or stops its work. */
  onSteer?: Steer;
}) => {
  const screen = screens[step.kind] as (
    step: TerminalStep,
    onAnswer: Answer,
    onSteer: Steer,
  ) => ReactNode;

  return <Box paddingX={1}>{screen(step, onAnswer, onSteer)}</Box>;
};
