import { Box, Text } from "ink";

import type { PermissionAnswer } from "../../agents/agentTask";
import type { WorkState } from "../../crib/taskRunner";
import { PermissionPrompt } from "./PermissionPrompt";

type WorkPanelProps = {
  critterName: string;
  work: WorkState;
  /** How many more of the critter's tasks are waiting. */
  waiting: number;
  onAnswer: (answer: PermissionAnswer) => void;
};

/**
 * What the checkout's agent is doing: the task under way, its latest steps,
 * and the question it is waiting on. Without an agent set up, it says how to
 * set one up instead.
 */
export function WorkPanel({ critterName, work, waiting, onAnswer }: WorkPanelProps) {
  if (work.agent.kind === "none") {
    return <Text color="yellow">{work.agent.reason}</Text>;
  }

  return (
    <Box flexDirection="column">
      <Text dimColor wrap="truncate-middle">
        Agent: {work.agent.label}
        {waiting > 0 ? ` · ${waiting} more ${waiting === 1 ? "task" : "tasks"} waiting` : ""}
      </Text>
      {work.task === null ? (
        <Text dimColor>
          No task right now. Give {critterName} one in the meadow, or run cribbit "…" here.
        </Text>
      ) : (
        <Text>
          Working on: <Text bold>{work.task.title}</Text>
        </Text>
      )}
      {work.activity.map((line, index) => (
        <Text dimColor key={`${index}-${line}`} wrap="truncate-end">
          {line}
        </Text>
      ))}
      {work.question === null ? null : (
        <PermissionPrompt critterName={critterName} onAnswer={onAnswer} question={work.question} />
      )}
    </Box>
  );
}
