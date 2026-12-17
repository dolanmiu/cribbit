import type { invoke } from "@tauri-apps/api/core";
import { describe, expect, it, vi } from "vitest";

import { desktopTurns } from "./desktopTurns";

/** The Rust side, with `free` turns left, which a turn given back frees again. */
const rustSide = (free: number) => {
  const calls: string[] = [];
  const call = vi.fn(async (command: string, args?: Record<string, unknown>) => {
    calls.push(args === undefined ? command : `${command} ${String(args.turn)}`);

    if (command === "give_agent_turn") {
      free += 1;
      return undefined;
    }

    if (free === 0) {
      return { turn: null, atOnce: 2 };
    }

    free -= 1;
    return { turn: `turn-${calls.length}`, atOnce: 2 };
  }) as unknown as typeof invoke;

  return { call, calls };
};

const never = new AbortController().signal;

describe("desktopTurns", () => {
  it("takes a turn from the Rust side, waiting and asking again while none is free", async () => {
    const { call, calls } = rustSide(1);
    const turns = desktopTurns(call, 5);
    const waiting = vi.fn();

    const giveBack = await turns.take(never, waiting);
    const next = turns.take(never, waiting);

    await vi.waitFor(() => expect(waiting).toHaveBeenCalledWith(2));
    giveBack();
    giveBack();

    await expect(next).resolves.toBeTypeOf("function");
    expect(waiting).toHaveBeenCalledOnce();
    expect(calls.filter((line) => line.startsWith("give_agent_turn"))).toEqual([
      "give_agent_turn turn-1",
    ]);
  });

  it("stops asking once it's told to stop waiting", async () => {
    const { call } = rustSide(0);
    const stop = new AbortController();
    const waiting = desktopTurns(call, 5).take(stop.signal, vi.fn());

    stop.abort(new Error("Stopped waiting."));

    await expect(waiting).rejects.toThrow("Stopped waiting.");
  });
});
