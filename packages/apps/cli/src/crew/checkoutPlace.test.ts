// @vitest-environment node
import { mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { checkoutPlaceOf } from "./checkoutPlace";
import { git } from "./terminalMachine";

let folder = "";
let checkout = "";

const asTester = (cwd: string, args: readonly string[]) =>
  git(cwd, ["-c", "user.name=Test", "-c", "user.email=test@example.com", ...args]);

beforeEach(async () => {
  folder = await realpath(await mkdtemp(join(tmpdir(), "punktown-checkout-")));
  checkout = join(folder, "meadow");
  await git(folder, ["init", "-q", "meadow"]);
  await writeFile(join(checkout, "README.md"), "# Meadow\n");
  await writeFile(join(checkout, "clock.ts"), "export {};\n");
  await git(checkout, ["add", "."]);
  await asTester(checkout, ["commit", "-qm", "First"]);
});

afterEach(async () => {
  await rm(folder, { recursive: true, force: true });
});

describe("checkoutPlaceOf", () => {
  it("reports the commits a task made, and what it left uncommitted, but not the person's own changes", async () => {
    const branch = await git(checkout, ["branch", "--show-current"]);
    // The person was already part way through something.
    await writeFile(join(checkout, "plan.md"), "Mine\n");
    const place = await checkoutPlaceOf(checkout)({ id: "t1", title: "Fix the clock" });

    expect(place.cwd).toBe(checkout);
    expect(place.brief).toBe("");

    await writeFile(join(checkout, "clock.ts"), "export const now = 1;\n");
    await asTester(checkout, ["commit", "-qam", "Fix the clock"]);
    await writeFile(join(checkout, "README.md"), "# Meadow, fixed\n");
    await writeFile(join(checkout, "notes.md"), "What I found\n");
    const head = await git(checkout, ["rev-parse", "--short", "HEAD"]);

    expect(await place.leave()).toBe(
      `On the branch ${branch}, it made 1 commit, up to ${head}, changing clock.ts. ` +
        "It left README.md and notes.md changed but not committed.",
    );
  });

  it("says nothing of a task that changed nothing", async () => {
    const place = await checkoutPlaceOf(checkout)({ id: "t2", title: "Look around" });

    expect(await place.leave()).toBeNull();
  });

  it("says nothing in a folder that isn't a git checkout", async () => {
    const place = await checkoutPlaceOf(folder)({ id: "t3", title: "Anywhere" });

    await writeFile(join(folder, "new.txt"), "\n");

    expect(place.cwd).toBe(folder);
    expect(await place.leave()).toBeNull();
  });
});
