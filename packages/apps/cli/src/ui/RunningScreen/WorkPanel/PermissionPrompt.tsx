import { Box, Text, useInput, useStdin } from "ink";

import type { PermissionAnswer, PermissionQuestion } from "@punktown/crib/agents";

type PermissionPromptProps = {
  critterName: string;
  question: PermissionQuestion;
  onAnswer: (answer: PermissionAnswer) => void;
  /** Whether the keys are free to answer, rather than taken by a message being typed. */
  listening?: boolean;
};

/** The key for each answer. */
const keys: Readonly<Record<string, PermissionAnswer>> = { y: "once", a: "always", n: "no" };

/** Whether the agent offers `answer`, which only "Don't allow" always is. */
const offers = (question: PermissionQuestion, answer: PermissionAnswer): boolean =>
  answer === "no" || (answer === "once" ? question.canOnce : question.canAlways);

/**
 * Asks the person whether the agent may go ahead, and takes their answer from
 * a single key, offering only the answers the agent does. Under the agent's
 * own words for the step is what would actually run, such as the command.
 * Meanwhile the critter shows as waiting on them in the meadow.
 */
export const PermissionPrompt = ({
  critterName,
  question,
  onAnswer,
  listening = true,
}: PermissionPromptProps) => {
  const { isRawModeSupported } = useStdin();

  useInput(
    (input) => {
      const answer = keys[input.toLowerCase()];

      if (answer !== undefined && offers(question, answer)) {
        onAnswer(answer);
      }
    },
    { isActive: isRawModeSupported && listening },
  );

  return (
    <Box borderColor="yellow" borderStyle="round" flexDirection="column" paddingX={1}>
      <Text>
        {critterName} wants to: <Text bold>{question.action}</Text>
      </Text>
      {question.detail !== null && <Text color="cyan">{question.detail}</Text>}
      <Text>
        {question.canOnce ? (
          <>
            <Text color="green">[y]</Text> Allow{"  "}
          </>
        ) : null}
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
