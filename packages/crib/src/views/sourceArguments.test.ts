import { describe, expect, it } from "vitest";

import { fillArguments, type ReadingMoment } from "./sourceArguments";

/** A Thursday evening in London, already Friday in Auckland. */
const london: ReadingMoment = {
  nowMs: Date.parse("2026-12-24T18:30:00Z"),
  timeZone: "Europe/London",
};
const auckland: ReadingMoment = { ...london, timeZone: "Pacific/Auckland" };

describe("fillArguments", () => {
  it("works dates out afresh, in the time zone of whoever's computer reads", () => {
    const given = {
      day: "{{today}}",
      week: { from: "{{monday}}", to: "{{monday+6}}" },
      ranges: ["{{today-30}}..{{today}}", "since {{month}}"],
      limit: 50,
      all: true,
    };

    expect(fillArguments(given, london)).toEqual({
      day: "2026-12-24",
      week: { from: "2026-12-21", to: "2026-12-27" },
      ranges: ["2026-11-24..2026-12-24", "since 2026-12-01"],
      limit: 50,
      all: true,
    });
    expect(fillArguments({ day: "{{ today + 7 }}" }, auckland)).toEqual({ day: "2027-01-01" });
  });

  it("gives moments a service can compare, from midnight where the reader is", () => {
    expect(fillArguments({ from: "{{midnight}}", to: "{{now+1}}" }, auckland)).toEqual({
      from: "2026-12-24T11:00:00.000Z",
      to: "2026-12-25T18:30:00.000Z",
    });
  });

  it("asks for an older page only when there's one to ask for", () => {
    const given = { chat: "family", before: "{{older}}" };

    expect(fillArguments(given, london)).toEqual({ chat: "family" });
    expect(fillArguments(given, { ...london, older: "message-40" })).toEqual({
      chat: "family",
      before: "message-40",
    });
  });

  it("says so rather than sending a word it doesn't know", () => {
    expect(() => fillArguments({ day: "{{tomorrow}}" }, london)).toThrow(/\{\{tomorrow\}\}.*today/);
  });
});
