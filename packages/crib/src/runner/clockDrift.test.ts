import { describe, expect, it } from "vitest";

import { measureClockDrift } from "./clockDrift";

/** Five minutes, which a computer's clock might run ahead of the server's. */
const ahead = 5 * 60_000;

describe("measureClockDrift", () => {
  it("measures from the server's stamp on a beat once it lands, not the stand-in shown before", () => {
    const drift = measureClockDrift();
    const sentMs = 1_000_000 + ahead;

    drift.saw(900_000);
    drift.sent(sentMs);
    // Firestore stands this computer's time in for a stamp still on its way.
    drift.saw(sentMs + 1);

    expect(drift.offsetMs()).toBe(0);

    drift.saw(1_000_100);
    drift.landed(sentMs + 200);

    expect(drift.offsetMs()).toBe(-ahead);
  });

  it("measures from a stamp that comes after its beat has landed", () => {
    const drift = measureClockDrift();

    drift.sent(2_000_000);
    drift.landed(2_000_400);
    drift.saw(2_000_000 - 30_000 + 200);

    expect(drift.offsetMs()).toBe(-30_000);
  });

  it("keeps what it measured when a beat is refused and the crib goes back to the last stamp", () => {
    const drift = measureClockDrift();

    drift.sent(1_000_000);
    drift.saw(1_000_000 - 4_000);
    drift.landed(1_000_000);
    drift.sent(1_020_000);
    drift.saw(1_020_001);
    drift.failed();
    drift.saw(1_000_000 - 4_000 + 1);

    expect(drift.offsetMs()).toBe(-4_000);
  });
});
