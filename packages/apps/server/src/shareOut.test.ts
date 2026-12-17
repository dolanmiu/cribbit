import { describe, expect, it } from "vitest";

import { cribsFor } from "./shareOut";

const cribs = Array.from({ length: 60 }, (_, at) => `crib-${at}`);

/** Which server runs each crib, when `servers` share them. */
const ownersOf = (servers: readonly string[]): ReadonlyMap<string, string> =>
  new Map(
    servers.flatMap((server) =>
      cribsFor(server, servers, cribs).map((cribId): [string, string] => [cribId, server]),
    ),
  );

describe("cribsFor", () => {
  it("gives every crib to one server, and each server a share", () => {
    const servers = ["a", "b", "c"];
    const shares = servers.map((server) => cribsFor(server, servers, cribs));

    expect([...shares.flat()].sort()).toEqual([...cribs].sort());
    shares.forEach((share) => expect(share.length).toBeGreaterThan(5));
  });

  it("moves only the cribs a joining server takes, and only the leaving one's", () => {
    const before = ownersOf(["a", "b"]);
    const joined = ownersOf(["a", "b", "c"]);
    const left = ownersOf(["b", "c"]);
    const moved = cribs.filter((cribId) => before.get(cribId) !== joined.get(cribId));
    const stayed = cribs.filter((cribId) => joined.get(cribId) !== "a");

    expect(moved.length).toBeGreaterThan(0);
    expect(moved.map((cribId) => joined.get(cribId))).toEqual(moved.map(() => "c"));
    expect(stayed.map((cribId) => left.get(cribId))).toEqual(
      stayed.map((cribId) => joined.get(cribId)),
    );
  });

  it("runs every crib alone, even before it sees itself on the roster", () => {
    expect(cribsFor("a", [], cribs)).toEqual(cribs);
    expect(cribsFor("a", ["a"], cribs)).toEqual(cribs);
  });
});
