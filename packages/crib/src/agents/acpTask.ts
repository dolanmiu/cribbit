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
import { stepDetail } from "./stepDetail";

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

/**
 * The options an agent may offer for each answer, the closest first. An
 * allowing answer is never widened: "once" is never sent as "always", which
 * would stop the agent asking for the rest of the task.
 */
const optionsFor: Readonly<Record<PermissionAnswer, readonly PermissionOptionKind[]>> = {
  once: ["allow_once"],
  always: ["allow_always"],
  no: ["reject_once", "reject_always"],
};

/** How a task that stopped for each reason went. `end_turn` is the only finish. */
const stopped: Readonly<Record<Exclude<StopReason, "end_turn">, string>> = {
  cancelled: "Stopped before it finished.",
  refusal: "The agent wouldn't do it.",
  max_tokens: "The agent ran out of room before it finished.",
  max_turn_requests: "The agent took too many steps without finishing.",
};

/** What an agent hears of the messages people sent it while it worked, as its next prompt. */
const toldWhileWorking = (messages: readonly string[]): string =>
  `Someone in this Cribbit household, watching you work, says:\n\n${messages.join("\n\n")}\n\n` +
  "Take that into account, and carry on with the task.";

/** JSON-RPC's code for a request an agent refuses until someone signs in to it. */
const authRequired = -32000;

/** The longest summary kept from what the agent last said. */
const summaryLength = 300;

const optionFor = (
  options: readonly PermissionOption[],
  answer: PermissionAnswer,
): PermissionOption | undefined =>
  optionsFor[answer]
    .map((kind) => options.find((each) => each.kind === kind))
    .find((each) => each !== undefined);

/**
 * The option that says the person's answer. One the agent didn't offer, which
 * the question never puts to anyone, is declined rather than widened.
 */
const chosenOption = (
  options: readonly PermissionOption[],
  answer: PermissionAnswer,
): RequestPermissionOutcome => {
  const option = optionFor(options, answer) ?? optionFor(options, "no");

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
 *
 * A message someone sends the agent as it works cuts its turn short, and
 * goes to it as the next prompt in the same session, so it keeps everything
 * it has done and learned. One sent while the agent waits on a question
 * waits for the answer, so no question is left hanging.
 */
export const runAcpTask = async (
  agent: Stream | AgentApp,
  task: AgentTask,
): Promise<AgentOutcome> => {
  let said = "";
  const steering = { asking: 0, told: [] as string[], cancel: (): void => {} };
  const cutShort = (): void => {
    if (steering.asking === 0 && steering.told.length > 0) {
      steering.cancel();
    }
  };
  const app = client({ name: "cribbit" })
    .onRequest(methods.client.session.requestPermission, async ({ params }) => {
      steering.asking += 1;

      const offers = (kind: PermissionOptionKind): boolean =>
        params.options.some((option) => option.kind === kind);
      const answer = await task
        .ask({
          action: params.toolCall.title ?? params.toolCall.kind ?? "do something",
          detail: stepDetail(params.toolCall, task.cwd),
          canOnce: offers("allow_once"),
          canAlways: offers("allow_always"),
        })
        .finally(() => {
          steering.asking -= 1;
        });

      // A task stopped while it asked has no answer; ACP has a cancelled turn's questions say so.
      if (task.signal.aborted) {
        return { outcome: { outcome: "cancelled" } };
      }

      // A message that came while the agent asked cuts its turn short once the answer has gone.
      setTimeout(cutShort, 0);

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
      const stopListening = task.messages?.listen((message) => {
        steering.told.push(message);
        cutShort();
      });

      steering.cancel = cancel;
      task.signal.addEventListener("abort", cancel, { once: true });

      try {
        let prompt = task.prompt;

        for (;;) {
          const { stopReason } = await connection.request(methods.agent.session.prompt, {
            sessionId,
            prompt: [{ type: "text", text: prompt }],
          });

          if (task.signal.aborted || steering.told.length === 0) {
            return stopReason === "end_turn"
              ? { ok: true, summary: summaryOf(said), said: said.trim() }
              : { ok: false, summary: stopped[stopReason], said: said.trim() };
          }

          prompt = toldWhileWorking(steering.told.splice(0));
          said = "";
        }
      } finally {
        stopListening?.();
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
