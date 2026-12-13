import ReactThreeTestRenderer from "@react-three/test-renderer";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Boards } from "@cribbit/crib";
import type { StoredHook } from "@cribbit/crib/firestore";

import { p } from "../../building/planFixtures.test-utils";
import type { PlacedFurniture } from "../../furniture/footprint";
import { named, namedLike } from "../../sceneQueries.test-utils";
import { Furnishings } from "./Furnishings";

vi.mock("../../mermaid/drawMermaid", () => ({
  drawMermaid: async () => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"></svg>',
}));

const furniture: readonly PlacedFurniture[] = [
  { id: "f1", kind: "bed", at: p(1, 5), rotation: 0 },
  { id: "f2", kind: "bookshelf", at: p(-2, 3), rotation: Math.PI / 2 },
];

const none: ReadonlySet<string> = new Set();

const noBoards: Boards = { layouts: [], cards: [] };

describe("Furnishings", () => {
  it("stands every piece where it was placed, turned as it was left", async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <Furnishings
        boards={noBoards}
        busy={none}
        furniture={furniture}
        hooks={[]}
        sheets={[]}
        tanks={new Map()}
        lifted={null}
        chosen={null}
        onPiece={null}
      />,
    );
    const shelf = renderer.scene.find(named("furniture f2"));

    expect(renderer.scene.findAll(namedLike("furniture "))).toHaveLength(2);
    expect(renderer.scene.findAll(named("bed"))).toHaveLength(1);
    expect(shelf.props.position).toEqual([-2, 0, 3]);
    expect(shelf.props["rotation-y"]).toBe(Math.PI / 2);
  });

  it("picks a piece up when clicked in Buy mode, and leaves it out while it's in hand", async () => {
    const onPiece = vi.fn();
    const renderer = await ReactThreeTestRenderer.create(
      <Furnishings
        boards={noBoards}
        busy={none}
        furniture={furniture}
        hooks={[]}
        sheets={[]}
        tanks={new Map()}
        lifted={null}
        chosen={null}
        onPiece={onPiece}
      />,
    );

    await renderer.fireEvent(renderer.scene.find(named("furniture f1")), "onPointerDown", {
      button: 0,
      stopPropagation: () => {},
    });

    expect(onPiece).toHaveBeenCalledWith(furniture[0]);

    await renderer.update(
      <Furnishings
        boards={noBoards}
        busy={none}
        furniture={furniture}
        hooks={[]}
        sheets={[]}
        tanks={new Map()}
        lifted="f1"
        chosen={null}
        onPiece={null}
      />,
    );

    expect(renderer.scene.findAll(named("furniture f1"))).toHaveLength(0);
    expect(renderer.scene.findAll(named("furniture f2"))).toHaveLength(1);
  });

  it("rings the piece whose card is open, and only that one", async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <Furnishings
        boards={noBoards}
        busy={none}
        chosen="f2"
        furniture={furniture}
        hooks={[]}
        sheets={[]}
        tanks={new Map()}
        lifted={null}
        onPiece={null}
      />,
    );

    expect(renderer.scene.findAll(named("chosen ring"))).toHaveLength(1);
    expect(renderer.scene.find(named("furniture f2")).findAll(named("chosen ring"))).toHaveLength(
      1,
    );
  });

  it("shows the pieces critters are using", async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <Furnishings
        boards={noBoards}
        busy={new Set(["f2"])}
        furniture={furniture}
        hooks={[]}
        sheets={[]}
        tanks={new Map()}
        lifted={null}
        chosen={null}
        onPiece={null}
      />,
    );

    expect(renderer.scene.findAll(named("book out"))).toHaveLength(1);
  });

  it("shows what agents wire up: the calendar's day, letters waiting and how a plant grows", async () => {
    // The test DOM has no canvas, so the page stays paper; what it shows is still named.
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);

    const pieces: readonly PlacedFurniture[] = [
      { id: "c", kind: "calendar", at: p(0, 4), rotation: 0 },
      { id: "l", kind: "letterbox", at: p(1, 4), rotation: 0 },
      { id: "g", kind: "potted-plant", at: p(2, 4), rotation: 0 },
      { id: "w", kind: "potted-plant", at: p(3, 4), rotation: 0 },
    ];
    const hook = (furnitureId: string, key: string, value: string): StoredHook => ({
      furnitureId,
      hook: key,
      value,
      wiring: "by hand",
      everyMinutes: 0,
      critterId: "pip",
      setAtMs: 1,
    });
    const renderer = await ReactThreeTestRenderer.create(
      <Furnishings
        boards={noBoards}
        busy={none}
        furniture={pieces}
        hooks={[
          hook("c", "today", "Stand-up at 10"),
          hook("l", "unread", "7"),
          hook("g", "health", "95"),
          hook("w", "health", "12"),
        ]}
        sheets={[]}
        tanks={new Map()}
        lifted={null}
        chosen={null}
        onPiece={null}
      />,
    );

    expect(renderer.scene.findAll(named("calendar page: Stand-up at 10"))).toHaveLength(1);
    expect(renderer.scene.findAll(named("letters waiting: 3"))).toHaveLength(1);
    expect(renderer.scene.findAll(named("flag up"))).toHaveLength(1);
    expect(renderer.scene.findAll(named("potted plant flowering"))).toHaveLength(1);
    expect(renderer.scene.findAll(named("potted plant wilting"))).toHaveLength(1);
  });

  it("shows the cards agents keep on each kanban board, and a blank one with none", async () => {
    const card = { note: "", column: "To do", lane: null, critterId: null, order: 0 };
    const renderer = await ReactThreeTestRenderer.create(
      <Furnishings
        boards={{
          layouts: [],
          cards: [
            { ...card, id: "c1", furnitureId: "k1", title: "Ship it" },
            { ...card, id: "c2", furnitureId: "k1", title: "Test it" },
            { ...card, id: "c3", furnitureId: "elsewhere", title: "Gone" },
          ],
        }}
        busy={none}
        furniture={[
          { id: "k1", kind: "kanban-board", at: p(0, 4), rotation: 0 },
          { id: "k2", kind: "kanban-board", at: p(2, 4), rotation: 0 },
        ]}
        hooks={[]}
        sheets={[]}
        tanks={new Map()}
        lifted={null}
        chosen={null}
        onPiece={null}
      />,
    );

    expect(renderer.scene.findAll(named("kanban board face: 2 cards"))).toHaveLength(1);
    expect(renderer.scene.findAll(named("kanban board face: 0 cards"))).toHaveLength(1);
  });

  it("shows how many diagrams each whiteboard holds", async () => {
    const diagram = {
      text: "flowchart LR\n A --> B",
      keptIn: null,
      critterId: "pip",
      writtenAtMs: 1,
    };
    const renderer = await ReactThreeTestRenderer.create(
      <Furnishings
        boards={noBoards}
        busy={none}
        furniture={[
          { id: "w1", kind: "whiteboard", at: p(0, 4), rotation: 0 },
          { id: "w2", kind: "whiteboard", at: p(2, 4), rotation: 0 },
        ]}
        hooks={[]}
        tanks={new Map()}
        sheets={[
          { ...diagram, id: "d1", furnitureId: "w1", title: "Flow" },
          { ...diagram, id: "d2", furnitureId: "w1", title: "Deploys", writtenAtMs: 2 },
          { ...diagram, id: "n1", furnitureId: "cabinet", title: "A note" },
        ]}
        lifted={null}
        chosen={null}
        onPiece={null}
      />,
    );

    expect(renderer.scene.findAll(named("whiteboard face: 2 diagrams"))).toHaveLength(1);
    expect(renderer.scene.findAll(named("whiteboard face: 0 diagrams"))).toHaveLength(1);
  });

  it("shows a piece with nothing wired up as it always was", async () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);

    const renderer = await ReactThreeTestRenderer.create(
      <Furnishings
        boards={noBoards}
        busy={none}
        furniture={[
          { id: "c", kind: "calendar", at: p(0, 4), rotation: 0 },
          { id: "g", kind: "potted-plant", at: p(2, 4), rotation: 0 },
        ]}
        hooks={[]}
        sheets={[]}
        tanks={new Map()}
        lifted={null}
        chosen={null}
        onPiece={null}
      />,
    );

    expect(renderer.scene.findAll(named("calendar page: nothing wired up"))).toHaveLength(1);
    expect(renderer.scene.findAll(named("potted plant growing"))).toHaveLength(1);
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});
