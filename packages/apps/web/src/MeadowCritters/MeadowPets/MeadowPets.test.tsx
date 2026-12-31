import ReactThreeTestRenderer from "@react-three/test-renderer";
import { describe, expect, it, vi } from "vitest";

import { minuteAt, type PetStock, type StoredPet } from "@punktown/crib";
import { yardOf } from "@punktown/crib/ground";
import { sampleCrib } from "@punktown/crib/testing/sampleCrib";
import { island } from "@punktown/crib/testing/sampleTown";

import { named } from "../../sceneQueries.test-utils";
import { MeadowCritters } from "../MeadowCritters";

const crib = sampleCrib();
const now = minuteAt(crib.clock, Date.now());

const pets: readonly StoredPet[] = [
  {
    id: "mochi",
    name: "Mochi",
    species: "cat",
    coat: "calico",
    adoptedAt: now - 30,
    fedAt: now - 2,
    ate: "tuna-tin",
  },
  {
    id: "bean",
    name: "Bean",
    species: "dog",
    coat: "spotty",
    adoptedAt: now - 30,
    fedAt: now - 24 * 60,
    ate: null,
  },
];

/** The meadow with Mochi just fed and Bean hungry, and `petStock` in for them. */
const meadowWith = (petStock: PetStock, onPet: ((petId: string) => void) | null = null) => {
  return ReactThreeTestRenderer.create(
    <MeadowCritters
      built={island}
      boards={{ layouts: [], cards: [] }}
      bubbles={new Map()}
      chats={[]}
      chosen={null}
      clock={crib.clock}
      critters={crib.critters}
      furniture={[]}
      hooks={[]}
      lifted={null}
      onCritter={null}
      onPet={onPet}
      onPiece={null}
      petStock={petStock}
      pets={pets}
      plantings={[]}
      sheets={[]}
      tanks={[]}
      tasks={[]}
      yard={yardOf(island, [], crib.critters.length)}
    />,
  );
};

describe("MeadowPets", () => {
  it("draws each pet in its coat: a cat at its bowl, and a dog waiting by an empty one", async () => {
    const renderer = await meadowWith({});

    expect(renderer.scene.find(named("pet mochi")).findAll(named("cat"))).toHaveLength(1);
    expect(renderer.scene.find(named("pet mochi")).findAll(named("bowl of tuna-tin"))).toHaveLength(
      1,
    );
    expect(renderer.scene.find(named("pet bean")).findAll(named("dog"))).toHaveLength(1);
    expect(renderer.scene.find(named("pet bean")).findAll(named("empty bowl"))).toHaveLength(1);
  });

  it("leaves its bowl once there's food in, and opens its card when it's clicked in Live", async () => {
    const onPet = vi.fn();
    const renderer = await meadowWith({ "dog-kibble": 3, "tennis-ball": 1 }, onPet);

    expect(renderer.scene.find(named("pet bean")).findAll(named("empty bowl"))).toHaveLength(0);

    await renderer.fireEvent(renderer.scene.find(named("pet bean")), "onClick", {
      delta: 0,
      stopPropagation: () => {},
    });

    expect(onPet).toHaveBeenCalledWith("bean");
  });
});
