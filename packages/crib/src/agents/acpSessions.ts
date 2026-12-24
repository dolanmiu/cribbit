import {
  type AgentCapabilities,
  type ClientContext,
  type McpServer,
  methods,
  type NewSessionRequest,
  type SessionConfigOption,
  type SessionModeState,
} from "@agentclientprotocol/sdk";

import type { SessionRole } from "./acpRole";
import type { AgentTask } from "./agentTask";
import type { Unanswered } from "./waitAtMost";

/** The session a task's agent works in, and whether it's an earlier try's, picked up. */
export type OpenSession = {
  readonly sessionId: string;
  readonly modes: SessionModeState | null | undefined;
  /** What the agent lets its session be set to, such as how hard it thinks. */
  readonly configOptions: readonly SessionConfigOption[] | null | undefined;
  readonly resumed: boolean;
};

/** How an agent picks an earlier session up: as it was, replayed, or not at all. */
const pickUpBy = (capabilities: AgentCapabilities | undefined): "resume" | "load" | null => {
  if (capabilities?.sessionCapabilities?.resume != null) {
    return "resume";
  }

  return capabilities?.loadSession === true ? "load" : null;
};

/**
 * Opens the session `task`'s agent works in. Another try at some work picks
 * up the conversation the earlier try had, so the agent keeps what it read,
 * tried and ruled out: by `session/resume` where the agent offers it, which
 * replays nothing, or else `session/load`, which replays the conversation,
 * while `replaying` says so, so none of it counts as this try's work. An
 * agent that can do neither, or can't find the session any more, starts a
 * new one as any other task does, and the person is told. Each way takes the
 * same `setup`, since a session picked up doesn't keep who its agent was.
 */
export const openSession = async (
  connection: ClientContext,
  capabilities: AgentCapabilities | undefined,
  task: Pick<AgentTask, "cwd" | "resume" | "report">,
  mcpServers: McpServer[],
  setup: SessionRole["setup"],
  handshake: <T>(request: Promise<T>) => Promise<T | Unanswered>,
  replaying: (on: boolean) => void,
): Promise<OpenSession | Unanswered> => {
  const { resume, cwd } = task;
  const given: NewSessionRequest = { cwd, mcpServers, ...setup };
  const by = resume === undefined ? null : pickUpBy(capabilities);

  if (resume !== undefined && by === null) {
    task.report("This agent can't pick its earlier conversation up, so it starts afresh.");
  }

  if (resume !== undefined && by !== null) {
    const { sessionId } = resume;
    const request =
      by === "resume"
        ? connection.request(methods.agent.session.resume, { sessionId, ...given })
        : connection.request(methods.agent.session.load, { sessionId, ...given });

    replaying(by === "load");

    const picked = await handshake(request.catch(() => null)).finally(() => replaying(false));

    if (typeof picked === "string") {
      return picked;
    }

    if (picked !== null) {
      return {
        sessionId,
        modes: picked.modes,
        configOptions: picked.configOptions,
        resumed: true,
      };
    }

    task.report("Its earlier conversation couldn't be picked up, so it starts afresh.");
  }

  const session = await handshake(connection.request(methods.agent.session.new, given));

  return typeof session === "string"
    ? session
    : {
        sessionId: session.sessionId,
        modes: session.modes,
        configOptions: session.configOptions,
        resumed: false,
      };
};
