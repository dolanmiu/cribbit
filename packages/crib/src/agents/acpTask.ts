import {
  type AgentApp,
  client,
  methods,
  type PermissionOption,
  type PermissionOptionKind,
  PROTOCOL_VERSION,
  type RequestPermissionOutcome,
  type StopReason,
  type Stream,
  type ToolKind,
} from "@agentclientprotocol/sdk";

import type { AgentActivity, SpendCost } from "@punktown/models";

import { agentFailure } from "./acpFailure";
import { sessionRole } from "./acpRole";
import { openSession } from "./acpSessions";
import type { AgentOutcome, AgentTask, PermissionAnswer } from "./agentTask";
import { keptFrom } from "./onlyLooking";
import { usableServers } from "./pluginServers";
import { settleSession, type Unsettled } from "./settleSession";
import { keepSpending } from "./spending";
import { stepDetail } from "./stepDetail";
import { keepSteps, kindOf } from "./steps";
import { waitAtMost } from "./waitAtMost";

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
  `Someone in this PunkTown household, watching you work, says:\n\n${messages.join("\n\n")}\n\n` +
  "Take that into account, and carry on with the task.";

/**
 * How long an agent gets to answer each step of the handshake. Generous,
 * since `npx` may fetch the agent before it can say anything, and an agent
 * may start its tools before it opens a session.
 */
export const handshakeMs = 3 * 60_000;

/**
 * How long an agent cut short for a message gets to end its turn before the
 * person hears that the message waits on it.
 */
export const cutShortMs = 15_000;

/** How a task went when the agent never got as far as starting it. */
const notStarted: Readonly<Record<Unsettled, AgentOutcome>> = {
  late: {
    ok: false,
    summary: `The agent didn't answer within ${handshakeMs / 60_000} minutes, so it was stopped.`,
  },
  stopped: { ok: false, summary: "Stopped before it finished." },
  wontAsk: {
    ok: false,
    summary: "The agent couldn't be set to ask before it changes anything, so it wasn't started.",
  },
};

/** What an agent says only while a turn is under way, which shows it has the prompt. */
const turnUpdates = new Set([
  "agent_message_chunk",
  "agent_thought_chunk",
  "tool_call",
  "tool_call_update",
  "plan",
]);

/** What the person hears when the agent hasn't stopped for their message yet. */
const stillFinishing =
  "The agent hasn't stopped to hear your message yet. It gets it as soon as its turn ends.";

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
 * waits for the answer, so no question is left hanging, and one sent before
 * the agent has started its turn waits for it to start, since agents can
 * miss a cancel that comes before the prompt. An agent that takes a while to
 * stop has the person told the message is waiting on it.
 *
 * An agent that doesn't answer the handshake within `handshakeMs` fails the
 * task, rather than holding its critter at work forever.
 */
export const runAcpTask = async (
  agent: Stream | AgentApp,
  task: AgentTask,
): Promise<AgentOutcome> => {
  let said = "";
  const spending = keepSpending();
  const steps = keepSteps();
  // An agent with only the village's tools has no files to change, as one that only looks doesn't.
  const changesNothing = task.onlyLooks === true || task.villageToolsOnly === true;
  // A session picked up by replaying it: none of it is this try's, but what it had cost counts.
  const replay = { on: false, cost: null as SpendCost | null };
  const steering = {
    asking: 0,
    told: [] as string[],
    // Whether the agent has shown it has the turn's prompt, and whether the turn was cut short.
    started: false,
    cutting: false,
    slow: undefined as ReturnType<typeof setTimeout> | undefined,
    cancel: (): void => {},
  };
  const cutShort = (): void => {
    if (
      steering.started &&
      !steering.cutting &&
      steering.asking === 0 &&
      steering.told.length > 0
    ) {
      steering.cutting = true;
      steering.cancel();
      steering.slow = setTimeout(() => task.report(stillFinishing), cutShortMs);
    }
  };
  const turnStarted = (): void => {
    if (!steering.started) {
      steering.started = true;
      cutShort();
    }
  };
  const app = client({ name: "punktown" })
    .onRequest(methods.client.session.requestPermission, async ({ params }) => {
      const step = steps.asked(params);

      steering.started = true;

      if (keptFrom(changesNothing, step.kind)) {
        const why = task.onlyLooks === true ? "only looking" : "at a writing desk";

        task.report(`Not allowed, ${why}: ${step.title ?? step.kind}`);
        return { outcome: chosenOption(params.options, "no") };
      }

      steering.asking += 1;

      const offers = (kind: PermissionOptionKind): boolean =>
        params.options.some((option) => option.kind === kind);
      const answer = await task
        .ask({
          action: step.title ?? step.kind ?? "do something",
          detail: stepDetail(step, task.cwd),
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
      task.heard?.();
      steps.hear(update);

      if (replay.on) {
        replay.cost = update.sessionUpdate === "usage_update" ? (update.cost ?? null) : replay.cost;
        return;
      }

      if (turnUpdates.has(update.sessionUpdate)) {
        turnStarted();
      }

      if (update.sessionUpdate === "usage_update") {
        spending.costs(update.cost);
      }

      if (update.sessionUpdate === "agent_message_chunk" && update.content.type === "text") {
        said += update.content.text;
      } else if (update.sessionUpdate === "agent_thought_chunk") {
        task.act("thinking");
      } else if (update.sessionUpdate === "tool_call") {
        const activity = activityOf[kindOf(update) ?? "other"];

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
      const handshake = <T>(request: Promise<T>) => waitAtMost(request, handshakeMs, task.signal);
      const started = await handshake(
        connection.request(methods.agent.initialize, {
          protocolVersion: PROTOCOL_VERSION,
          clientCapabilities: {},
        }),
      );

      if (typeof started === "string") {
        return notStarted[started];
      }

      const { usable, skipped } = usableServers(
        task.mcpServers,
        started.agentCapabilities?.mcpCapabilities,
      );

      if (skipped.length > 0) {
        task.report(
          `This agent can't use remote servers, so it works without ${skipped.map(({ name }) => name).join(", ")}.`,
        );
      }

      const { setup, lead } = sessionRole(started.agentCapabilities, task);
      const session = await openSession(
        connection,
        started.agentCapabilities,
        task,
        usable,
        setup,
        handshake,
        (on) => {
          replay.on = on;
        },
      );

      if (typeof session === "string") {
        return notStarted[session];
      }

      const { sessionId, resumed } = session;

      task.onSession?.(sessionId);

      if (resumed) {
        spending.since(replay.cost ?? task.resume?.spentBefore);
        task.report("Picked its earlier conversation up.");
      }

      const unsettled = await settleSession(
        connection,
        session,
        {
          asksIn: task.asksIn ?? null,
          changesNothing,
          thinksLittle: task.thinksLittle === true,
        },
        handshake,
      );

      if (unsettled !== null) {
        return notStarted[unsettled];
      }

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
        let prompt = lead + (resumed ? (task.resume?.prompt ?? task.prompt) : task.prompt);

        for (;;) {
          steering.started = false;
          steering.cutting = false;

          const answer = await connection.request(methods.agent.session.prompt, {
            sessionId,
            prompt: [{ type: "text", text: prompt }],
          });
          const { stopReason } = answer;

          clearTimeout(steering.slow);
          spending.answered(answer);

          if (task.signal.aborted || steering.told.length === 0) {
            const spent = spending.spent();

            return stopReason === "end_turn"
              ? { ok: true, summary: summaryOf(said), said: said.trim(), spent }
              : { ok: false, summary: stopped[stopReason], said: said.trim(), spent };
          }

          prompt = toldWhileWorking(steering.told.splice(0));
          said = "";
        }
      } finally {
        clearTimeout(steering.slow);
        stopListening?.();
        task.signal.removeEventListener("abort", cancel);
      }
    });
  } catch (error) {
    const failure = agentFailure(error, task.key);

    if (failure === null) {
      throw error;
    }

    return task.signal.aborted
      ? notStarted.stopped
      : { ok: false, summary: failure.slice(0, summaryLength), spent: spending.spent() };
  }
};
