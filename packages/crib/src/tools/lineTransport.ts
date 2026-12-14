import {
  deserializeMessage,
  type JSONRPCMessage,
  type Transport,
} from "@modelcontextprotocol/server";

/**
 * The crib's tools' end of a channel that carries one MCP message a line, as
 * the bridge an agent starts does (`toolsBridge`). The runner hosting the
 * tools reads the lines off the channel, however it gets them, and hands
 * each one over; the tools' replies go back through `write`.
 */
export type LineTransport = Transport & {
  /** Takes a line the agent's end sent. */
  readonly receive: (line: string) => void;
  /** Says the agent's end has gone, so the tools let go too. */
  readonly ended: () => void;
};

const errorOf = (error: unknown): Error => {
  return error instanceof Error ? error : new Error(String(error));
};

/**
 * An MCP transport over lines: `write` sends one, without its newline, and
 * `hangUp` closes the channel. Lines that come in before the tools start
 * listening wait for them, so none is lost to the moment they take to
 * connect.
 */
export const lineTransport = (
  write: (line: string) => Promise<void> | void,
  hangUp: () => void,
): LineTransport => {
  let started = false;
  let closed = false;
  const early: string[] = [];

  const transport: LineTransport = {
    start: async () => {
      started = true;
      early.splice(0).forEach((line) => transport.receive(line));
    },
    send: async (message: JSONRPCMessage) => {
      if (!closed) {
        await write(JSON.stringify(message));
      }
    },
    close: async () => {
      if (closed) {
        return;
      }

      closed = true;
      hangUp();
      transport.onclose?.();
    },
    receive: (line) => {
      if (closed || line.trim().length === 0) {
        return;
      }

      if (!started) {
        early.push(line);
        return;
      }

      try {
        const message = deserializeMessage(line);

        transport.onmessage?.(message);
      } catch (error) {
        transport.onerror?.(errorOf(error));
      }
    },
    ended: () => {
      void transport.close();
    },
  };

  return transport;
};
