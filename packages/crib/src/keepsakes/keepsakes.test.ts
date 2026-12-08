import { describe, expect, it } from "vitest";

import { keepsakePlace, keepsakeProblem } from "./keepsakes";

describe("keepsakePlace", () => {
  it("tells a web address from a file's full path", () => {
    expect(keepsakePlace("https://www.notion.so/q3-roadmap")).toBe("web");
    expect(keepsakePlace("http://localhost:3000/report")).toBe("web");
    expect(keepsakePlace("/home/sam/notes/roadmap.md")).toBe("file");
    expect(keepsakePlace("~/notes/roadmap.md")).toBe("file");
    expect(keepsakePlace("C:\\Users\\sam\\roadmap.md")).toBe("file");
  });

  it("refuses anything a player couldn't safely open or find", () => {
    expect(keepsakePlace("javascript:alert(1)")).toBeNull();
    expect(keepsakePlace("HTTPS://example.com")).toBeNull();
    expect(keepsakePlace("notes/roadmap.md")).toBeNull();
    expect(keepsakePlace("https://example.com/a b")).toBeNull();
  });
});

describe("keepsakeProblem", () => {
  it("says what to put right", () => {
    expect(keepsakeProblem("Roadmap", "https://example.com")).toBeNull();
    expect(keepsakeProblem(" ", "https://example.com")).toMatch(/Say what it is/);
    expect(keepsakeProblem("Roadmap", "roadmap.md")).toMatch(/full path/);
    expect(keepsakeProblem("Roadmap", `https://example.com/${"a".repeat(2048)}`)).toMatch(
      /2048 characters/,
    );
  });
});
