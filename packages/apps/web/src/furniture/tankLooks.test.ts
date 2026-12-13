import { describe, expect, it } from "vitest";

import { tankCareLasts } from "@cribbit/crib";

import { tankLooksAt, tankLooksFrom } from "./tankLooks";

const furniture = [
  { id: "bowl", kind: "fishbowl" as const, at: { x: 0, z: 0 }, rotation: 0 },
  { id: "jar", kind: "moss-jar" as const, at: { x: 2, z: 0 }, rotation: 0 },
  { id: "bed", kind: "bed" as const, at: { x: 4, z: 0 }, rotation: 0 },
];

describe("tankLooksAt", () => {
  it("looks at every tank and nothing else, as fresh when it was never kept", () => {
    const looks = tankLooksFrom(tankLooksAt(furniture, [], 500));

    expect([...looks.keys()]).toEqual(["bowl", "jar"]);
    expect(looks.get("jar")).toEqual({ tend: "fine", clean: "fine", tended: false });
  });

  it("shows a tank just fed, then hungry and murky as it goes untended", () => {
    const tanks = [{ furnitureId: "bowl", tendedAt: 100, cleanedAt: 100 }];
    const fed = tankLooksFrom(tankLooksAt(furniture, tanks, 105)).get("bowl");
    const left = tankLooksFrom(
      tankLooksAt(furniture, tanks, 100 + tankCareLasts.aquarium.clean),
    ).get("bowl");

    expect(fed).toEqual({ tend: "fine", clean: "fine", tended: true });
    expect(left).toEqual({ tend: "neglected", clean: "neglected", tended: false });
  });

  it("writes the same while nothing about a tank's look changes", () => {
    const tanks = [{ furnitureId: "jar", tendedAt: 100, cleanedAt: 100 }];

    expect(tankLooksAt(furniture, tanks, 200)).toBe(tankLooksAt(furniture, tanks, 260));
  });
});
