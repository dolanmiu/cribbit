import type {
  RequestPermissionRequest,
  SessionUpdate,
  ToolCall,
  ToolCallUpdate,
  ToolKind,
} from "@agentclientprotocol/sdk";

type Meta = { readonly [key: string]: unknown } | null | undefined;

/** How Codex marks a step that uses a server's tool, and a question about one. */
const serverToolMarks: readonly string[] = ["is_mcp_tool_call", "is_mcp_tool_approval"];

const usesServerTool = (meta: Meta): boolean =>
  serverToolMarks.some((mark) => meta?.[mark] === true);

/**
 * The kind of a step an agent takes, or `null` for one that uses a tool of a
 * server's, whatever kind it's called. Codex calls every one of those running
 * a command, so a task that only looks would be refused the village's tools.
 */
export const kindOf = ({ kind, _meta }: Pick<ToolCall, "kind" | "_meta">): ToolKind | null =>
  usesServerTool(_meta) ? null : (kind ?? null);

/**
 * Keeps what an agent said of each step as it told of it, for when it asks
 * about one. The protocol lets a question leave out whatever hasn't changed
 * since, and Codex leaves out even which tool it means.
 */
export const keepSteps = () => {
  const told = new Map<string, ToolCall>();

  return {
    hear: (update: SessionUpdate): void => {
      if (update.sessionUpdate === "tool_call") {
        told.set(update.toolCallId, update);
      }
    },
    /** The step a question is about, with all that's known of it. */
    asked: ({
      toolCall,
      _meta,
    }: Pick<RequestPermissionRequest, "toolCall" | "_meta">): ToolCallUpdate => {
      const before = told.get(toolCall.toolCallId);
      const kind = kindOf({
        kind: toolCall.kind ?? before?.kind,
        _meta: { ...before?._meta, ...toolCall._meta, ..._meta },
      });

      return {
        ...toolCall,
        kind,
        title: toolCall.title ?? before?.title,
        rawInput: toolCall.rawInput ?? before?.rawInput,
        content: toolCall.content ?? before?.content,
        locations: toolCall.locations ?? before?.locations,
      };
    },
  };
};
