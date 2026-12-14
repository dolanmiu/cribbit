// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

import { lineTransport } from "./lineTransport";

const ping = { jsonrpc: "2.0", id: 1, method: "ping" } as const;

describe("lineTransport", () => {
  it("holds lines that come before the tools start listening, then hands them over in order", async () => {
    const transport = lineTransport(vi.fn(), vi.fn());
    const heard: unknown[] = [];

    transport.onmessage = (message) => heard.push(message);
    transport.receive(JSON.stringify(ping));
    transport.receive(JSON.stringify({ ...ping, id: 2 }));

    expect(heard).toEqual([]);

    await transport.start();

    expect(heard).toEqual([ping, { ...ping, id: 2 }]);
  });

  it("sends each message as a line, and says when a line isn't one", async () => {
    const write = vi.fn();
    const transport = lineTransport(write, vi.fn());
    const onerror = vi.fn();

    transport.onerror = onerror;
    await transport.start();
    await transport.send({ jsonrpc: "2.0", id: 1, result: {} });
    transport.receive("not a message");

    expect(write).toHaveBeenCalledWith('{"jsonrpc":"2.0","id":1,"result":{}}');
    expect(onerror).toHaveBeenCalledOnce();
  });

  it("hangs up once, and hears nothing more, when the agent's end goes", async () => {
    const write = vi.fn();
    const hangUp = vi.fn();
    const transport = lineTransport(write, hangUp);
    const onclose = vi.fn();
    const onmessage = vi.fn();

    transport.onclose = onclose;
    transport.onmessage = onmessage;
    await transport.start();
    transport.ended();
    await transport.close();
    transport.receive(JSON.stringify(ping));
    await transport.send({ jsonrpc: "2.0", id: 1, result: {} });

    expect(hangUp).toHaveBeenCalledOnce();
    expect(onclose).toHaveBeenCalledOnce();
    expect(onmessage).not.toHaveBeenCalled();
    expect(write).not.toHaveBeenCalled();
  });
});
