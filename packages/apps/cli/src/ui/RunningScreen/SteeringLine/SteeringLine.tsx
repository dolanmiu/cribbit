import { Box, Text } from "ink";

import type { AtWork, SteeringState } from "../steering";

type SteeringLineProps = {
  state: SteeringState;
  /** The crewmate the keys steer, or `null` with nobody at work. */
  steered: AtWork | null;
  /** Whether Tab has another crewmate at work to move to. */
  more: boolean;
};

/**
 * What the keys do to the work under way, under the crew's work: the keys to
 * press, the message being typed, or the stop to confirm, and then how it
 * went.
 */
export const SteeringLine = ({ state, steered, more }: SteeringLineProps) => {
  if (steered !== null && state.mode === "telling") {
    return (
      <Box flexDirection="column">
        <Text>
          Tell {steered.name}: {state.draft}
          <Text inverse> </Text>
        </Text>
        <Text dimColor>Enter sends it, Esc doesn't.</Text>
      </Box>
    );
  }

  if (steered !== null && state.mode === "stopping") {
    return (
      <Text color="yellow">
        Stop {steered.name}'s task, "{steered.title}"? Press s again to stop it, or any other key to
        carry on.
      </Text>
    );
  }

  return (
    <Box flexDirection="column">
      {steered === null ? null : (
        <Text dimColor>
          [t] Tell {steered.name} something{"  "}[s] Stop {steered.name}'s task
          {more ? "  [tab] Next critter" : ""}
        </Text>
      )}
      {state.notice === null ? null : <Text>{state.notice}</Text>}
    </Box>
  );
};
