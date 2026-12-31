import { describe, expect, it } from "vitest";

import { tankCareLasts } from "@punktown/crib";

import { tankLooksAt, tankLooksFrom } from "./tankLooks";

const furniture = [
  { id: "bowl", kind: "fishbowl" as const, at: { x: 0, z: 0 }, rotation: 0 },
  { id: "jar", kind: "moss-jar" as const, at: { x: 2, z: 0 }, rotation: 0 },
  { id: "bed", kind: "bed" as const, at: { x: 4, z: 0 }, rotation: 0 },
];

describe("tankLooksAt", () => {
  it("looks at every tank and nothing else, as fresh when it was never kept", () => {
    const looks = tankLooksFrom(tankLooksAt(furniture, [], [], 500));

    expect([...looks.keys()]).toEqual(["bowl", "jar"]);
    expect(looks.get("jar")).toEqual({ tend: "fine", clean: "fine", tended: false, plants: [] });
  });

  it("shows a tank just fed, then hungry and murky as it goes untended", () => {
    const tanks = [{ furnitureId: "bowl", tendedAt: 100, cleanedAt: 100 }];
    const fed = tankLooksFrom(tankLooksAt(furniture, tanks, [], 105)).get("bowl");
    const left = tankLooksFrom(
      tankLooksAt(furniture, tanks, [], 100 + tankCareLasts.aquarium.clean),
    ).get("bowl");

    expect(fed).toEqual({ tend: "fine", clean: "fine", tended: true, plants: [] });
    expect(left).toEqual({ tend: "neglected", clean: "neglected", tended: false, plants: [] });
  });

  it("writes the same while nothing about a tank's look changes", () => {
    const tanks = [{ furnitureId: "jar", tendedAt: 100, cleanedAt: 100 }];

    expect(tankLooksAt(furniture, tanks, [], 200)).toBe(tankLooksAt(furniture, tanks, [], 260));
  });

  it("shows what grows in an aquarium, and looks different once something's planted", () => {
    const plantings = [{ furnitureId: "bowl", plants: { "moss-ball": 1, eelgrass: 1 } }];

    expect(tankLooksFrom(tankLooksAt(furniture, [], plantings, 500)).get("bowl")?.plants).toEqual([
      "eelgrass",
      "moss-ball",
    ]);
    expect(tankLooksAt(furniture, [], plantings, 500)).not.toBe(
      tankLooksAt(furniture, [], [], 500),
    );
  });
});
