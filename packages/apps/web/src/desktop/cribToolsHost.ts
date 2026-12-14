import type { McpServer } from "@modelcontextprotocol/server";
import { Channel, invoke } from "@tauri-apps/api/core";

import {
  type HostedTools,
  type LineTransport,
  lineTransport,
  toolsBridge,
} from "@cribbit/crib/tools";

/** What the desktop app says of the agents connected to the crib's tools, as `ToolsEvent` in Rust. */
export type ToolsEvent =
  /** An agent's bridge said the token, and is let in. */
  | { readonly kind: "open"; readonly connection: number }
  /** A line it sent, which is one MCP message. */
  | { readonly kind: "line"; readonly connection: number; readonly line: string }
  /** It has gone. */
  | { readonly kind: "close"; readonly connection: number };

/** A door the desktop app opened for the bridges, as `OpenedDoor` in Rust. */
type OpenedDoor = {
  readonly door: number;
  readonly port: number;
  readonly token: string;
  /** The Node that runs the bridge. */
  readonly node: string;
};

/**
 * Hosts the crib's tools here, in the window, for a checkout's agents, as
 * the terminal hosts them for its own. A web view can't listen for the
 * bridge each agent starts, so the desktop app opens the door and passes its
 * lines here and back; each agent that connects gets its own
 * `makeServer()`. Stopping closes the door, hanging up on any still there.
 */
export const hostCribTools = async (makeServer: () => McpServer): Promise<HostedTools> => {
  const connected = new Map<number, LineTransport>();
  // An agent only connects once it has the door's address, given below.
  let door = 0;
  const events = new Channel<ToolsEvent>((event) => {
    const { connection } = event;

    if (event.kind === "open") {
      const transport = lineTransport(
        (line) => invoke("send_to_crib_tools", { door, connection, line }),
        // The window never hangs up on one agent: closing the door hangs up on them all.
        () => {},
      );

      connected.set(connection, transport);
      makeServer()
        .connect(transport)
        .catch(() => connected.delete(connection));
      return;
    }

    if (event.kind === "line") {
      connected.get(connection)?.receive(event.line);
      return;
    }

    connected.get(connection)?.ended();
    connected.delete(connection);
  });
  const opened = await invoke<OpenedDoor>("open_crib_tools", { onEvent: events });

  door = opened.door;

  return {
    servers: [toolsBridge(opened.node, opened)],
    stop: async () => {
      await invoke("close_crib_tools", { door });
      connected.forEach((transport) => transport.ended());
      connected.clear();
    },
  };
};
