import ReactThreeTestRenderer from "@react-three/test-renderer";
import { afterEach, describe, expect, it, vi } from "vitest";

import { sampleCrib } from "@cribbit/crib/testing/sampleCrib";
import type { AgentStatus } from "@cribbit/models";

import type { Vec2 } from "../building/geometry/vec2";
import { emptyPlan } from "../building/plan/buildPlan";
import { critterPlaces, deskSpot } from "../critters/places/critterPlaces";
import { named, namedLike } from "../sceneQueries.test-utils";
import { MeadowCritters } from "./MeadowCritters";

const household = sampleCrib().critters;
const pip = household.find((critter) => critter.name === "Pip");

/** The household with Pip's status changed, as its agent moves it along. */
function withPip(status: AgentStatus) {
  return household.map((critter) => (critter === pip ? { ...critter, status } : critter));
}

function spotOf(status: AgentStatus): Vec2 {
  const critters = withPip(status);

  return critterPlaces(critters)[critters.findIndex((critter) => critter.name === "Pip")].spot;
}

async function createMeadow(status: AgentStatus) {
  const renderer = await ReactThreeTestRenderer.create(
    <MeadowCritters critters={withPip(status)} plan={emptyPlan} />,
  );
  const whereIsPip = () => {
    const { position } = renderer.scene.find(named(`critter ${pip?.id}`)).instance as unknown as {
      position: { x: number; z: number };
    };

    return { x: position.x, z: position.z };
  };

  return { renderer, whereIsPip };
}

function preferLessMotion() {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("MeadowCritters", () => {
  it("gives each critter its species' figure and a desk of its own", async () => {
    const { renderer } = await createMeadow("working");

    expect(renderer.scene.findAll(namedLike("critter "))).toHaveLength(household.length);
    expect(renderer.scene.findAll(namedLike("desk "))).toHaveLength(household.length);
    expect(
      ["frog", "rabbit", "bear"].map((kind) => renderer.scene.findAll(named(kind)).length),
    ).toEqual([1, 1, 1]);
  });

  it("floats the needs-you dot over each critter waiting on you, and only those", async () => {
    const { renderer } = await createMeadow("working");

    expect(renderer.scene.findAll(named("needs you"))).toHaveLength(1);

    await renderer.update(<MeadowCritters critters={withPip("blocked")} plan={emptyPlan} />);

    expect(renderer.scene.findAll(named("needs you"))).toHaveLength(2);
  });

  it("starts out where each critter belongs, without walking there", async () => {
    const { renderer, whereIsPip } = await createMeadow("working");

    await renderer.advanceFrames(1, 0.016);

    expect(whereIsPip()).toEqual(spotOf("working"));
    expect(whereIsPip()).toEqual(deskSpot(household.indexOf(pip ?? household[0])));
  });

  it("walks a critter over to you when it needs you, a step at a time", async () => {
    const { renderer, whereIsPip } = await createMeadow("working");
    const desk = spotOf("working");
    const you = spotOf("blocked");

    await renderer.update(<MeadowCritters critters={withPip("blocked")} plan={emptyPlan} />);
    await renderer.advanceFrames(5, 0.1);

    const partWay = whereIsPip();

    expect(partWay).not.toEqual(desk);
    expect(partWay).not.toEqual(you);

    await renderer.advanceFrames(100, 0.1);

    expect(whereIsPip().x).toBeCloseTo(you.x);
    expect(whereIsPip().z).toBeCloseTo(you.z);
  });

  it("moves a critter straight there for people who ask for less motion", async () => {
    preferLessMotion();

    const { renderer, whereIsPip } = await createMeadow("working");

    await renderer.update(<MeadowCritters critters={withPip("complete")} plan={emptyPlan} />);
    await renderer.advanceFrames(1, 0.016);

    expect(whereIsPip()).toEqual(spotOf("complete"));
  });
});
