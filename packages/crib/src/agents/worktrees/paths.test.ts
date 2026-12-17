import { describe, expect, it } from "vitest";

import { isAbsolutePath, within } from "./paths";

describe("within", () => {
  it("joins parts under a folder with the separator the folder uses", () => {
    expect(within("/home/pip/worktrees", "t1")).toBe("/home/pip/worktrees/t1");
    expect(within("/home/pip/burrow/", "./.env")).toBe("/home/pip/burrow/.env");
    expect(within("C:\\Users\\pip\\burrow", ".git")).toBe("C:\\Users\\pip\\burrow\\.git");
    expect(within("/", "tmp")).toBe("/tmp");
  });
});

describe("isAbsolutePath", () => {
  it("knows a path from the top of a drive from one from somewhere", () => {
    expect(isAbsolutePath("/etc/passwd")).toBe(true);
    expect(isAbsolutePath("C:\\Windows")).toBe(true);
    expect(isAbsolutePath(".git/rebase-merge")).toBe(false);
    expect(isAbsolutePath("config/.env")).toBe(false);
  });
});
