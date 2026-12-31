import { describe, expect, it } from "vitest";

import { olderTaskDefaults } from "@punktown/models";

import type { QueuedTask } from "../runningCrib";
import type { CheckoutCritter } from "./checkoutCritter";
import { crewOf, leastBusy } from "./crew";

const meadow: CheckoutCritter = { home: "abc123", name: "meadow", species: "frog" };

const task = (id: string, critterId: string, state: QueuedTask["state"]): QueuedTask => ({
  id,
  critterId,
  title: id,
  state,
  order: 0,
  updatedAtMs: 0,
  ...olderTaskDefaults,
});

describe("crewOf", () => {
  it("is the checkout's own critter alone, for a crew of one", () => {
    expect(crewOf(meadow, 1)).toEqual([{ ...meadow, id: "abc123", inCheckout: true }]);
  });

  it("numbers each crewmate under the checkout's home, and works it apart from the checkout", () => {
    const [own, second, third] = crewOf(meadow, 3);

    expect(own.inCheckout).toBe(true);
    expect([second, third]).toEqual([
      expect.objectContaining({
        id: "abc123-2",
        home: "abc123",
        name: "meadow 2",
        inCheckout: false,
      }),
      expect.objectContaining({
        id: "abc123-3",
        home: "abc123",
        name: "meadow 3",
        inCheckout: false,
      }),
    ]);
    expect(new Set(crewOf(meadow, 3).map(({ species }) => species)).size).toBe(3);
    expect(crewOf(meadow, 3)).toEqual(crewOf(meadow, 3));
  });

  it("keeps a long checkout name to a critter's name with its number", () => {
    const long = crewOf({ ...meadow, name: "x".repeat(40) }, 2)[1];

    expect(long.name).toBe(`${"x".repeat(37)} 2`);
  });
});

describe("leastBusy", () => {
  it("picks the crewmate with the least work open, the earliest on a tie", () => {
    const crew = crewOf(meadow, 3);

    expect(leastBusy({ tasks: [] }, crew).id).toBe("abc123");
    expect(
      leastBusy(
        {
          tasks: [
            task("a", "abc123", "active"),
            task("b", "abc123-2", "queued"),
            task("c", "abc123-3", "done"),
          ],
        },
        crew,
      ).id,
    ).toBe("abc123-3");
  });
});
