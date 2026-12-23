import { describe, expect, it } from "vitest";

import { schedulePrompt, workedOutFrom } from "./schedulePrompt";

const calendar = { days: ["mon", "fri"], times: [480], task: "Say what's on today" } as const;

describe("schedulePrompt", () => {
  it("gives the agent what was said, what it keeps to now and the time where they are", () => {
    const prompt = schedulePrompt(
      "Moss",
      { shifts: [{ ...calendar, id: "a", startedAtMs: 1 }], timeZone: "Europe/Paris" },
      "Make it 9 instead",
      Date.parse("2026-12-23T12:05:00Z"),
    );

    expect(prompt).toContain("Make it 9 instead");
    expect(prompt).toContain("it's 13:05 on wed, 2026-12-23");
    expect(prompt).toContain(
      '{"shifts":[{"days":["mon","fri"],"times":["08:00"],"task":"Say what\'s on today"}]}',
    );
  });
});

describe("workedOutFrom", () => {
  const reply = (...shifts: unknown[]) => workedOutFrom(JSON.stringify({ shifts }));
  const said = { days: ["fri", "mon"], times: ["8:00"], task: " Say what's on today " };

  it("reads the shifts out of a reply, tidied, whatever is said around them", () => {
    expect(reply(said)).toEqual({ kind: "shifts", shifts: [calendar] });
    expect(
      workedOutFrom(`Here you are:\n\`\`\`json\n${JSON.stringify({ shifts: [said] })}\n\`\`\``),
    ).toEqual({ kind: "shifts", shifts: [calendar] });
    expect(reply()).toEqual({ kind: "shifts", shifts: [] });
  });

  it("passes on why the agent couldn't", () => {
    expect(workedOutFrom('{"problem": "Which Friday?"}')).toEqual({
      kind: "problem",
      problem: "Which Friday?",
    });
  });

  it.each([
    "I've set that up for you!",
    "{ not json }",
    '{"shifts": "daily"}',
    JSON.stringify({ shifts: [said, { ...said, times: ["25:00"] }] }),
    JSON.stringify({ shifts: [{ ...said, times: ["08:00", "noon"] }] }),
    JSON.stringify({ shifts: [{ ...said, days: ["someday"] }] }),
    JSON.stringify({ shifts: [{ ...said, task: " " }] }),
  ])("keeps none of a reply that doesn't hold together: %s", (text) => {
    expect(workedOutFrom(text)).toMatchObject({
      kind: "problem",
      problem: expect.stringContaining("couldn't be read"),
    });
  });

  it("turns down more work than a critter may keep", () => {
    expect(reply({ ...said, times: ["08:00", "08:05"] })).toMatchObject({
      problem: expect.stringContaining("too often"),
    });
    expect(reply(...Array.from({ length: 13 }, () => said))).toMatchObject({
      problem: expect.stringContaining("more than the 12 shifts"),
    });
  });
});
