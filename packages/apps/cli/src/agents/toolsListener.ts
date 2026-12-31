import { randomBytes, timingSafeEqual } from "node:crypto";
import { type AddressInfo, createServer, type Socket } from "node:net";
import { createInterface } from "node:readline";

import {
  type HostableServer,
  type HostTools,
  type LineTransport,
  lineTransport,
  toolsBridge,
  type ToolsDoor,
} from "@punktown/crib/tools";

/** The terminal's door for its agent's bridge, and how to close it. */
export type ToolsListener = ToolsDoor & {
  /** Hangs up on every agent still connected, and stops listening. */
  readonly stop: () => Promise<void>;
};

/** How long a connection gets to say the token before it's turned away. */
const knockMs = 5000;

const isToken = (said: string, token: string): boolean => {
  const given = Buffer.from(said);
  const expected = Buffer.from(token);

  return given.length === expected.length && timingSafeEqual(given, expected);
};

/**
 * Listens on this computer only for the bridge each task's agent starts
 * (`toolsBridge`), and serves tools to every one that says the token, each
 * with its own `makeServer()`. The tools run here, in the terminal, so they
 * use its own connection to the crib and its sign-ins.
 */
export const listenForTools = (makeServer: () => HostableServer): Promise<ToolsListener> => {
  const token = randomBytes(32).toString("hex");
  const sockets = new Set<Socket>();

  const serve = (socket: Socket): void => {
    let transport: LineTransport | null = null;
    const lines = createInterface({ input: socket, crlfDelay: Infinity });
    const tooSlow = setTimeout(() => socket.destroy(), knockMs);

    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
    socket.on("error", () => socket.destroy());
    lines.on("line", (line) => {
      if (transport !== null) {
        transport.receive(line);
        return;
      }

      clearTimeout(tooSlow);

      if (!isToken(line, token)) {
        socket.destroy();
        return;
      }

      transport = lineTransport(
        (reply) => {
          socket.write(`${reply}\n`);
        },
        () => socket.end(),
      );
      makeServer()
        .connect(transport)
        .catch(() => socket.destroy());
    });
    lines.on("close", () => {
      clearTimeout(tooSlow);
      transport?.ended();
    });
  };

  const server = createServer(serve);

  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address() as AddressInfo;

      resolve({
        port,
        token,
        stop: () =>
          new Promise((done) => {
            sockets.forEach((socket) => socket.destroy());
            server.close(() => done());
          }),
      });
    });
  });
};

/** Hosts tools in the terminal, for bridges that run on the same Node as it does. */
export const hostTools: HostTools = async (name, makeServer) => {
  const listener = await listenForTools(makeServer);

  return { servers: [toolsBridge(name, process.execPath, listener)], stop: listener.stop };
};
