import type { SessionModeState, ToolKind } from "@agentclientprotocol/sdk";

/** The steps that change the checkout or run something, which a task that only looks never takes. */
const changing: ReadonlySet<ToolKind> = new Set<ToolKind>(["edit", "delete", "move", "execute"]);

/**
 * Whether a step of `kind` is refused without asking anyone. A task that only
 * looks into something is a question, not a change, so its agent may read
 * and search all it likes but never edits a file or runs a command, however
 * it asks; a step the agent doesn't say the kind of still goes to the person.
 * The same keeps an agent at a writing desk to the village's tools, where it
 * can't be told to leave its own off: agents say no kind for a server's tool.
 */
export const keptFrom = (onlyLooks: boolean, kind: ToolKind | null | undefined): boolean =>
  onlyLooks && kind != null && changing.has(kind);

/** What agents call their mode for changing nothing, such as Codex's `read-only`. */
const lookingModes: readonly string[] = ["read-only", "readonly", "read_only"];

/**
 * The agent's own mode for changing nothing, where it offers one and isn't in
 * it already, so it doesn't even try. Some agents change files without
 * asking, which a refusal can't stop. A planning mode isn't one: agents end
 * it by asking to start changing things.
 */
export const lookingMode = (modes: SessionModeState | null | undefined): string | null => {
  const mode = modes?.availableModes.find(({ id }) => lookingModes.includes(id.toLowerCase()));

  return mode === undefined || mode.id === modes?.currentModeId ? null : mode.id;
};
