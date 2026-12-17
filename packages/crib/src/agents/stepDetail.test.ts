import { describe, expect, it } from "vitest";

import { stepDetail } from "./stepDetail";

const cwd = "/work/burrow";

describe("stepDetail", () => {
  it("shows the command a step runs, whether a line or a program and its arguments", () => {
    expect(stepDetail({ toolCallId: "t", rawInput: { command: "npm test" } }, cwd)).toBe(
      "$ npm test",
    );
    expect(stepDetail({ toolCallId: "t", rawInput: { command: ["git", "push", "-f"] } }, cwd)).toBe(
      "$ git push -f",
    );
  });

  it("names the files a step makes and changes, from the checkout's top", () => {
    const detail = stepDetail(
      {
        toolCallId: "t",
        content: [
          { type: "diff", path: "/work/burrow/src/clock.ts", oldText: "a", newText: "b" },
          { type: "diff", path: "/work/burrow/NOTES.md", newText: "new" },
        ],
      },
      cwd,
    );

    expect(detail).toBe("Creates NOTES.md\nChanges src/clock.ts");
  });

  it("names the paths a step touches, keeping ones outside the checkout whole", () => {
    expect(
      stepDetail(
        {
          toolCallId: "t",
          locations: [
            { path: "/work/burrow/a.ts" },
            { path: "/etc/hosts" },
            { path: "/work/burrow/a.ts" },
          ],
        },
        cwd,
      ),
    ).toBe("In a.ts, /etc/hosts");
  });

  it("counts out only the first few of many paths", () => {
    const locations = Array.from({ length: 8 }, (_, index) => ({ path: `${cwd}/f${index}` }));

    expect(stepDetail({ toolCallId: "t", locations }, cwd)).toBe(
      "In f0, f1, f2, f3, f4 and 3 more",
    );
  });

  it("says nothing for a step that carries none of these", () => {
    expect(stepDetail({ toolCallId: "t", title: "Think", rawInput: { query: "x" } }, cwd)).toBe(
      null,
    );
  });
});
