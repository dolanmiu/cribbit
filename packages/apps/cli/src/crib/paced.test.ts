// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { paced } from "./paced";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

const start = () => {
  const sent: string[] = [];
  const pacer = paced<string>(8000, (value) => sent.push(value));

  return { pacer, sent };
};

describe("paced", () => {
  it("sends the first value at once, and nothing twice running", () => {
    const { pacer, sent } = start();

    pacer.offer("reading");
    vi.advanceTimersByTime(9000);
    pacer.offer("reading");

    expect(sent).toEqual(["reading"]);
  });

  it("holds a value offered too soon, then sends only the latest", () => {
    const { pacer, sent } = start();

    pacer.offer("reading");
    pacer.offer("writing");
    pacer.offer("running");
    vi.advanceTimersByTime(7999);

    expect(sent).toEqual(["reading"]);

    vi.advanceTimersByTime(1);

    expect(sent).toEqual(["reading", "running"]);
  });

  it("sends nothing when the flurry ends where it started", () => {
    const { pacer, sent } = start();

    pacer.offer("reading");
    pacer.offer("writing");
    pacer.offer("reading");
    vi.advanceTimersByTime(8000);

    expect(sent).toEqual(["reading"]);
  });

  it("drops what's waiting when reset, and sends the next value as new", () => {
    const { pacer, sent } = start();

    pacer.offer("reading");
    pacer.offer("writing");
    pacer.reset();
    vi.advanceTimersByTime(8000);

    expect(sent).toEqual(["reading"]);

    pacer.offer("reading");

    expect(sent).toEqual(["reading", "reading"]);
  });
});
