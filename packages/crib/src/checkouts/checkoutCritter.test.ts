import { describe, expect, it } from "vitest";

import { checkoutCritter } from "./checkoutCritter";

describe("checkoutCritter", () => {
  // Made with Node's `createHash`, as the terminal made every home before this
  // was shared, so critters already in cribs keep their ids.
  it("keeps the home every terminal has given a checkout's critter so far", async () => {
    await expect(checkoutCritter("machine-a", "/Users/sam/git/meadow")).resolves.toEqual({
      home: "8d2e34c331919b1006fd02e0976e1b59",
      name: "meadow",
      species: "frog",
    });
  });

  it("gives the same folder on another computer a home of its own", async () => {
    const mine = await checkoutCritter("machine-a", "/srv/meadow");
    const theirs = await checkoutCritter("machine-b", "/srv/meadow");

    expect(mine.home).not.toBe(theirs.home);
    expect(mine.home).not.toContain("machine");
  });

  it("names it after the checkout's folder on Windows too", async () => {
    await expect(checkoutCritter("machine-a", "C:\\Users\\sam\\burrow")).resolves.toMatchObject({
      name: "burrow",
    });
  });

  it("calls a critter at the top of the disk a critter", async () => {
    await expect(checkoutCritter("machine-a", "/")).resolves.toMatchObject({ name: "Critter" });
  });
});
