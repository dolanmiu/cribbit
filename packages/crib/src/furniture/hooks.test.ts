import { describe, expect, it } from "vitest";

import { hookNumber, hookValueProblem } from "./hooks";

describe("hookValueProblem", () => {
  it("takes any short line of text", () => {
    expect(hookValueProblem("text", "Stand-up at 10")).toBeNull();
    expect(hookValueProblem("text", "  ")).toBe("Give it something to show.");
    expect(hookValueProblem("text", "x".repeat(121))).toBe("Keep it to 120 characters.");
  });

  it("takes only a whole number for a count, and one up to 100 for a level", () => {
    expect(hookValueProblem("count", "3")).toBeNull();
    expect(hookValueProblem("count", "three")).toBe("A count is a whole number, such as 3.");
    expect(hookValueProblem("count", "-1")).not.toBeNull();
    expect(hookValueProblem("level", "100")).toBeNull();
    expect(hookValueProblem("level", "101")).toBe("A level is a whole number from 0 to 100.");
    expect(hookValueProblem("level", "42.5")).not.toBeNull();
  });
});

describe("hookNumber", () => {
  it("reads the number a count or level shows, and nothing from anything else", () => {
    expect(hookNumber(" 7 ")).toBe(7);
    expect(hookNumber("lots")).toBeNull();
  });
});
