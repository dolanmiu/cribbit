// @vitest-environment node
import { mkdir, mkdtemp, realpath, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { critterSpecies } from "@punktown/models";

import { findCheckout, machineId } from "./checkout";

let scratch: string;

beforeEach(async () => {
  scratch = await realpath(await mkdtemp(join(tmpdir(), "punktown-checkout-")));
});

afterEach(async () => {
  await rm(scratch, { recursive: true, force: true });
});

describe("machineId", () => {
  it("makes this computer's id once, privately, and keeps it", async () => {
    const config = join(scratch, "config");
    const id = await machineId(config);

    expect(id).toMatch(/^[\da-f-]{36}$/);
    expect(await machineId(config)).toBe(id);
    expect((await stat(join(config, "machine-id"))).mode & 0o777).toBe(0o600);
  });
});

describe("findCheckout", () => {
  it("finds the same critter from anywhere inside a checkout, named after its folder", async () => {
    const project = join(scratch, "meadow-project");
    await mkdir(join(project, ".git"), { recursive: true });
    await mkdir(join(project, "src", "deep"), { recursive: true });

    const fromTop = await findCheckout(project, "machine-a");
    const fromInside = await findCheckout(join(project, "src", "deep"), "machine-a");

    expect(fromInside).toEqual(fromTop);
    expect(fromTop).toMatchObject({ path: project, name: "meadow-project" });
    expect(fromTop.home).toMatch(/^[\da-f]{32}$/);
    expect(critterSpecies).toContain(fromTop.species);
  });

  it("gives the same folder on another computer a home of its own", async () => {
    const mine = await findCheckout(scratch, "machine-a");
    const theirs = await findCheckout(scratch, "machine-b");

    expect(mine.home).not.toBe(theirs.home);
    expect(mine.home).not.toContain("machine");
  });
});
