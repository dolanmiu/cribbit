import {
  type AgentApp,
  client,
  methods,
  type PermissionOption,
  type PermissionOptionKind,
  PROTOCOL_VERSION,
  RequestError,
  type RequestPermissionOutcome,
  type StopReason,
  type Stream,
  type ToolKind,
} from "@agentclientprotocol/sdk";

import type { AgentActivity } from "@cribbit/models";

import type { AgentOutcome, AgentTask, PermissionAnswer } from "./agentTask";
import { usableServers } from "./pluginServers";

/**
 * What each kind of step an agent takes looks like in the meadow. Deleting
 * and moving files are writing as much as editing is; switching modes and
 * steps of no kind say nothing about what the agent is up to.
 */
const activityOf: Readonly<Record<ToolKind, AgentActivity | null>> = {
  read: "reading",
  edit: "writing",
  delete: "writing",
  move: "writing",
  search: "searching",
  execute: "running",
  think: "thinking",
  fetch: "fetching",
  switch_mode: null,
  other: null,
};

/** The options an agent may offer for each answer, the closest first. */
const optionsFor: Readonly<Record<PermissionAnswer, readonly PermissionOptionKind[]>> = {
  once: ["allow_once", "allow_always"],
  always: ["allow_always", "allow_once"],
  no: ["reject_once", "reject_always"],
};

/** How a task that stopped for each reason went. `end_turn` is the only finish. */
const stopped: Readonly<Record<Exclude<StopReason, "end_turn">, string>> = {
  cancelled: "Stopped before it finished.",
  refusal: "The agent wouldn't do it.",
  max_tokens: "The agent ran out of room before it finished.",
  max_turn_requests: "The agent took too many steps without finishing.",
};

/** JSON-RPC's code for a request an agent refuses until someone signs in to it. */
const authRequired = -32000;

/** The longest summary kept from what the agent last said. */
const summaryLength = 300;

const chosenOption = (
  options: readonly PermissionOption[],
  answer: PermissionAnswer,
): RequestPermissionOutcome => {
  const option = optionsFor[answer]
    .map((kind) => options.find((each) => each.kind === kind))
    .find((each) => each !== undefined);

  return option === undefined
    ? { outcome: "cancelled" }
    : { outcome: "selected", optionId: option.optionId };
};

const summaryOf = (said: string): string => {
  const trimmed = said.trim();

  return trimmed.length === 0 ? "Done." : trimmed.slice(-summaryLength);
};

/**
 * Runs `task` with an agent that speaks the Agent Client Protocol (ACP), the
 * open standard editors use to drive coding agents. Any ACP agent works the
 * same way: Claude, Codex, Gemini, Qwen Code or whatever someone has set up,
 * each with its own model provider and keys. The terminal offers no file or
 * shell access of its own, so the agent works on the checkout directly and
 * asks before it acts, and the person answers in the terminal.
 */
export const runAcpTask = async (
  agent: Stream | AgentApp,
  task: AgentTask,
): Promise<AgentOutcome> => {
  let said = "";
  const app = client({ name: "cribbit" })
    .onRequest(methods.client.session.requestPermission, async ({ params }) => {
      const answer = await task.ask({
        action: params.toolCall.title ?? params.toolCall.kind ?? "do something",
        canAlways: params.options.some(({ kind }) => kind === "allow_always"),
      });

      return { outcome: chosenOption(params.options, answer) };
    })
    .onNotification(methods.client.session.update, ({ params: { update } }) => {
      if (update.sessionUpdate === "agent_message_chunk" && update.content.type === "text") {
        said += update.content.text;
      } else if (update.sessionUpdate === "agent_thought_chunk") {
        task.act("thinking");
      } else if (update.sessionUpdate === "tool_call") {
        const activity = activityOf[update.kind ?? "other"];

        // What it says after its last step is its account of the task.
        said = "";
        task.report(update.title);

        if (activity !== null) {
          task.act(activity);
        }
      }
    });

  try {
    return await app.connectWith(agent, async (connection) => {
      const { agentCapabilities } = await connection.request(methods.agent.initialize, {
        protocolVersion: PROTOCOL_VERSION,
        clientCapabilities: {},
      });
      const { usable, skipped } = usableServers(
        task.mcpServers,
        agentCapabilities?.mcpCapabilities,
      );

      if (skipped.length > 0) {
        task.report(
          `This agent can't use remote servers, so it works without ${skipped.map(({ name }) => name).join(", ")}.`,
        );
      }

      const { sessionId } = await connection.request(methods.agent.session.new, {
        cwd: task.cwd,
        mcpServers: usable,
      });
      const cancel = (): void => {
        void connection.notify(methods.agent.session.cancel, { sessionId });
      };

      task.signal.addEventListener("abort", cancel, { once: true });

      try {
        const { stopReason } = await connection.request(methods.agent.session.prompt, {
          sessionId,
          prompt: [{ type: "text", text: task.prompt }],
        });

        return stopReason === "end_turn"
          ? { ok: true, summary: summaryOf(said), said: said.trim() }
          : { ok: false, summary: stopped[stopReason] };
      } finally {
        task.signal.removeEventListener("abort", cancel);
      }
    });
  } catch (error) {
    if (error instanceof RequestError && error.code === authRequired) {
      return {
        ok: false,
        summary: "The agent needs signing in: set its API key, or sign in to it once on its own.",
      };
    }

    throw error;
  }
};
