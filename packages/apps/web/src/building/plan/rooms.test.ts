import { describe, expect, it } from "vitest";

import { reversePath } from "@punktown/crib/ground";

import { built, p, square } from "../planFixtures.test-utils";
import { findRooms, isInRoom } from "./rooms";

const circle = Array.from({ length: 33 }, (_, step) => {
  const angle = (step / 32) * Math.PI * 2;

  return p(5 + Math.cos(angle), 5 + Math.sin(angle));
});

describe("findRooms", () => {
  it("finds the floor enclosed by a closed loop, whichever way it was drawn", () => {
    for (const outline of [square(0, 0, 2), reversePath(square(0, 0, 2))]) {
      const rooms = findRooms(built(outline));

      expect(rooms).toHaveLength(1);
      expect(rooms[0].area).toBeCloseTo(4);
      expect(rooms[0].outline).toHaveLength(4);
    }
  });

  it("finds no rooms where walls do not close", () => {
    expect(findRooms(built([p(0, 0), p(2, 0), p(2, 2), p(0, 2)]))).toEqual([]);
  });

  it("splits a room in two with a wall drawn across it", () => {
    const rooms = findRooms(
      built(
        [p(0, 0), p(1, 0), p(2, 0), p(2, 2), p(1, 2), p(0, 2), p(0, 0)],
        [p(1, -1), p(1, 0), p(1, 2), p(1, 3)],
      ),
    );

    expect(rooms.map((room) => room.area).sort()).toEqual([2, 2]);
  });

  it("ignores walls that stick into a room without closing anything", () => {
    const rooms = findRooms(built(square(0, 0, 2), [p(2, 1), p(1, 1)]));

    expect(rooms).toHaveLength(1);
    expect(rooms[0].area).toBeCloseTo(4);
  });

  it("finds round rooms and rooms inside rooms", () => {
    const rooms = findRooms(built(circle, square(0, 0, 3), square(1, 1, 1)));

    expect(rooms.map((room) => Math.round(room.area * 100) / 100).sort()).toEqual([1, 3.12, 9]);
  });

  it("finds a room between two walls that share both ends", () => {
    const lens = built([p(0, 0), p(4, 0)], [p(0, 0), p(2, 1), p(4, 0)]);

    expect(findRooms(lens).map((room) => room.area)).toEqual([2]);
  });
});

describe("isInRoom", () => {
  it("tells indoors from outdoors", () => {
    const [room] = findRooms(built(square(0, 0, 2)));

    expect(isInRoom(room, p(1, 1))).toBe(true);
    expect(isInRoom(room, p(3, 1))).toBe(false);
    expect(isInRoom(room, p(1, -1))).toBe(false);
  });
});
