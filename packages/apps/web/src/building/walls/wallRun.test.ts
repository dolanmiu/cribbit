import { describe, expect, it } from "vitest";

import type { Lot } from "../grid/lot";
import { runSegments, snapRunEnd } from "./wallRun";
import { segmentKey } from "./wallSegment";

const lot: Lot = { minX: 0, minZ: 0, maxX: 6, maxZ: 6 };
const centre = { x: 3, z: 3 };

describe("snapRunEnd", () => {
  it("stays put until the pointer leaves the starting corner", () => {
    expect(snapRunEnd(centre, centre, lot)).toBe(centre);
  });

  it("straightens a drag that is mostly along one axis", () => {
    expect(snapRunEnd(centre, { x: 6, z: 2 }, lot)).toEqual({ x: 6, z: 3 });
    expect(snapRunEnd(centre, { x: 4, z: 0 }, lot)).toEqual({ x: 3, z: 0 });
    expect(snapRunEnd(centre, { x: 1, z: 3 }, lot)).toEqual({ x: 1, z: 3 });
  });

  it("turns a drag near 45° into a true diagonal of the nearest length", () => {
    expect(snapRunEnd(centre, { x: 5, z: 4 }, lot)).toEqual({ x: 5, z: 5 });
    expect(snapRunEnd(centre, { x: 1, z: 2 }, lot)).toEqual({ x: 1, z: 1 });
    // Past 22.5° off an axis, a drag counts as diagonal.
    expect(snapRunEnd(centre, { x: 5, z: 2 }, lot)).toEqual({ x: 5, z: 1 });
  });

  it("stops a diagonal at the lot's edge rather than leaving it", () => {
    expect(snapRunEnd({ x: 4, z: 1 }, { x: 6, z: 4 }, lot)).toEqual({ x: 6, z: 3 });
    expect(snapRunEnd({ x: 1, z: 4 }, { x: 0, z: 2 }, lot)).toEqual({ x: 0, z: 3 });
  });
});

describe("runSegments", () => {
  it("splits a run into tile-length segments in canonical order", () => {
    expect(runSegments({ x: 2, z: 1 }, { x: 0, z: 1 }).map(segmentKey)).toEqual([
      "1,1:2,1",
      "0,1:1,1",
    ]);
    expect(runSegments({ x: 0, z: 2 }, { x: 2, z: 0 }).map(segmentKey)).toEqual([
      "0,2:1,1",
      "1,1:2,0",
    ]);
  });

  it("has nothing to build for a run that has not moved", () => {
    expect(runSegments(centre, centre)).toEqual([]);
  });
});
