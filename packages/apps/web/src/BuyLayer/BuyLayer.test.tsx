import ReactThreeTestRenderer from "@react-three/test-renderer";
import { describe, expect, it, vi } from "vitest";

import { meadowLot } from "../building/lot/meadowLot";
import { p } from "../building/planFixtures.test-utils";
import { named, ofType } from "../sceneQueries.test-utils";
import { BuyLayer } from "./BuyLayer";

describe("BuyLayer", () => {
  it("draws the piece in hand as a see-through ghost, sage where it fits and terracotta where not", async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <BuyLayer
        ghost={{ kind: "rug", at: p(0, 5), rotation: 0, misfit: null }}
        lot={meadowLot}
        onPointer={vi.fn()}
      />,
    );
    const colourOf = () =>
      renderer.scene.find(named("ghost fits")).findAll(ofType("MeshBasicMaterial"))[0].props.color;

    expect(renderer.scene.findAll(named("lot pad"))).toHaveLength(1);
    expect(colourOf()).toBe("#7d9d7c");

    await renderer.update(
      <BuyLayer
        ghost={{ kind: "rug", at: p(0, 5), rotation: 0, misfit: "on another piece" }}
        lot={meadowLot}
        onPointer={vi.fn()}
      />,
    );

    expect(
      renderer.scene.find(named("ghost blocked")).findAll(ofType("MeshBasicMaterial"))[0].props
        .color,
    ).toBe("#b4756b");
  });
});
