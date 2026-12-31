import { Box, Text } from "ink";

import { needSpecs } from "@punktown/crib";
import type { PermissionAnswer, WorkState } from "@punktown/crib/agents";

import { PermissionPrompt } from "./PermissionPrompt";

/** A job a critter has shared out among its team, and is waiting for. */
export type SharedJob = {
  readonly id: string;
  readonly title: string;
  /** Who still has parts of it, in words. */
  readonly waitsFor: string;
};

type WorkPanelProps = {
  critterName: string;
  work: WorkState;
  /** What the critter is doing in the meadow, in words, if it's anything in particular. */
  doing?: string | null;
  /** How many more of the critter's tasks are waiting. */
  waiting: number;
  /** The jobs its team has parts of, which it takes up again once they're in. */
  sharedOut?: readonly SharedJob[];
  onAnswer: (answer: PermissionAnswer) => void;
  /**
   * Whether the keys answer this critter's question. Only one crewmate's
   * question takes keys at a time; another's waits its turn.
   */
  answersHere?: boolean;
  /** Whether to say whose work it is, for a checkout with a crew. */
  named?: boolean;
  /** Whether the keys are free to answer, rather than taken by a message being typed. */
  listening?: boolean;
};

/**
 * What one of the checkout's agents is doing: the task under way, its latest
 * steps, the question it is waiting on, and what its critter has out with its
 * team. Without an agent set up, it says
 * how to set one up instead.
 */
export const WorkPanel = ({
  critterName,
  work,
  doing = null,
  waiting,
  sharedOut = [],
  onAnswer,
  answersHere = true,
  named = false,
  listening = true,
}: WorkPanelProps) => {
  if (work.agent.kind === "none") {
    return <Text color="yellow">{work.agent.reason}</Text>;
  }

  return (
    <Box flexDirection="column">
      <Text dimColor wrap="truncate-middle">
        {named ? `${critterName} · ` : ""}Agent: {work.agent.label}
        {waiting > 0 ? ` · ${waiting} more ${waiting === 1 ? "task" : "tasks"} waiting` : ""}
      </Text>
      {work.task === null && work.onBreak !== null ? (
        <Text>
          On a break: {(doing ?? needSpecs[work.onBreak].activity).toLowerCase()}
          {waiting > 0 ? ". The next task waits until it's back." : "."}
        </Text>
      ) : work.task === null && sharedOut.length > 0 ? null : work.task === null ? (
        <Text dimColor>
          No task right now. Give {critterName} one in the meadow, or run punktown "…" here.
        </Text>
      ) : (
        <Text>
          Working on: <Text bold>{work.task.title}</Text>
        </Text>
      )}
      {sharedOut.map(({ id, title, waitsFor }) => (
        <Text key={id}>
          Shared out: <Text bold>{title}</Text>, waiting for {waitsFor}
        </Text>
      ))}
      {work.activity.map((line, index) => (
        <Text dimColor key={`${index}-${line}`} wrap="truncate-end">
          {line}
        </Text>
      ))}
      {work.question === null ? null : answersHere ? (
        <PermissionPrompt
          critterName={critterName}
          listening={listening}
          onAnswer={onAnswer}
          question={work.question}
        />
      ) : (
        <Text color="yellow" wrap="truncate-end">
          {critterName} wants to: {work.question.action} (asks here next, or answer in the meadow)
        </Text>
      )}
    </Box>
  );
};
