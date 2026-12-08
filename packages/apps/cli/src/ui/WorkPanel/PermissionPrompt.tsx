import { Box, Text, useInput, useStdin } from "ink";

import type { PermissionAnswer, PermissionQuestion } from "../../agents/agentTask";

type PermissionPromptProps = {
  critterName: string;
  question: PermissionQuestion;
  onAnswer: (answer: PermissionAnswer) => void;
};

/** The key for each answer. */
const keys: Readonly<Record<string, PermissionAnswer>> = { y: "once", a: "always", n: "no" };

/**
 * Asks the person whether the agent may go ahead, and takes their answer from
 * a single key. Meanwhile the critter shows as waiting on them in the meadow.
 */
export const PermissionPrompt = ({ critterName, question, onAnswer }: PermissionPromptProps) => {
  const { isRawModeSupported } = useStdin();

  useInput(
    (input) => {
      const answer = keys[input.toLowerCase()];

      if (answer !== undefined && (answer !== "always" || question.canAlways)) {
        onAnswer(answer);
      }
    },
    { isActive: isRawModeSupported },
  );

  return (
    <Box borderColor="yellow" borderStyle="round" flexDirection="column" paddingX={1}>
      <Text>
        {critterName} wants to: <Text bold>{question.action}</Text>
      </Text>
      <Text>
        <Text color="green">[y]</Text> Allow{"  "}
        {question.canAlways ? (
          <>
            <Text color="green">[a]</Text> Always allow{"  "}
          </>
        ) : null}
        <Text color="red">[n]</Text> Don't allow
      </Text>
    </Box>
  );
};
