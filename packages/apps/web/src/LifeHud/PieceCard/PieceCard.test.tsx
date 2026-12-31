import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import {
  type Boards,
  copyAgainTitle,
  furnitureSpecs,
  keepElsewhereTitle,
  type Larder,
  wireUpTitle,
} from "@punktown/crib";
import type { StoredHook } from "@punktown/crib/firestore";
import type { PlacedFurniture } from "@punktown/crib/ground";
import { costOf } from "@punktown/models";

import type { InhabitedCrib } from "../../crib/cribSnapshot";
import { householdAt } from "../../crib/householdAt";
import { useSampleCrib } from "../../crib/sampleCrib.test-utils";
import { PieceCard } from "./PieceCard";

/** What the open card's shop tag says against `label`. */
const factOf = (label: string): string | null =>
  screen.getByText(label, { selector: "dt" }).nextElementSibling?.textContent ?? null;

const calendar: PlacedFurniture = {
  id: "cal-1",
  kind: "calendar",
  at: { x: 1, z: 4 },
  rotation: 0,
};
const rug: PlacedFurniture = { id: "rug-1", kind: "rug", at: { x: 2, z: 4 }, rotation: 0 };
const bed: PlacedFurniture = { id: "bed-1", kind: "bed", at: { x: 3, z: 4 }, rotation: 0 };
const fridge: PlacedFurniture = { id: "fridge-1", kind: "fridge", at: { x: 4, z: 4 }, rotation: 0 };
const stove: PlacedFurniture = { id: "stove-1", kind: "stove", at: { x: 5, z: 4 }, rotation: 0 };
const wireUpToday = wireUpTitle("calendar", furnitureSpecs.calendar.hooks[0], "cal-1");

/** The sample crib with Pip moved into a checkout, so its agent can be asked. */
const withAgent = (crib: InhabitedCrib, hooks: readonly StoredHook[] = []): InhabitedCrib => {
  const [pip, ...rest] = crib.critters;

  return { ...crib, critters: [{ ...pip, home: "burrow-home" }, ...rest], hooks };
};

const Harness = ({
  piece = calendar,
  hooks,
  boards,
  agent = true,
  using,
  onQueue,
  onShop,
  larder,
}: {
  piece?: PlacedFurniture;
  onShop?: () => void;
  larder?: Larder;
  using?: readonly string[];
  hooks?: readonly StoredHook[];
  boards?: Boards;
  agent?: boolean;
  onQueue?: (critterId: string, title: string) => Promise<void>;
}) => {
  const meadow = useSampleCrib();
  const [closed, setClosed] = useState(false);
  const shown = {
    ...meadow.crib,
    boards: boards ?? meadow.crib.boards,
    larder: larder ?? meadow.crib.larder,
    furniture: [piece],
  };
  const crib = agent ? withAgent(shown, hooks) : shown;

  return closed ? null : (
    <PieceCard
      crib={crib}
      onClose={() => setClosed(true)}
      onQueue={onQueue ?? meadow.queueTask}
      onShop={onShop ?? vi.fn()}
      onPetShop={vi.fn()}
      views={meadow.views}
      household={householdAt(crib, crib.clock.minute)}
      minute={crib.clock.minute}
      onSend={meadow.sendCritter}
      onKeepTank={meadow.keepTank}
      onPlant={meadow.plant}
      onTakeOutPlant={meadow.takeOutPlant}
      sender={crib.critters[0].id}
      piece={piece}
      using={using}
    />
  );
};

describe("PieceCard", () => {
  it("says what an unwired hook is for, and asks a critter's agent to wire it up", async () => {
    const onQueue = vi.fn(async () => {});

    render(<Harness onQueue={onQueue} />);

    expect(screen.getByRole("region", { name: "Calendar" })).toHaveTextContent(
      furnitureSpecs.calendar.hooks[0].hint,
    );

    fireEvent.click(screen.getByRole("button", { name: `Ask Pip to wire up "What's on today"` }));

    expect(onQueue).toHaveBeenCalledWith(expect.any(String), wireUpToday);
  });

  it("says who's on it once the task is queued, rather than asking twice", async () => {
    render(<Harness />);

    fireEvent.click(screen.getByRole("button", { name: /^Ask Pip/ }));

    expect(await screen.findByText("Pip is on it.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Ask Pip/ })).not.toBeInTheDocument();
  });

  it("writes out what a wired hook shows, how it was wired and how it's kept", () => {
    render(
      <Harness
        hooks={[
          {
            furnitureId: "cal-1",
            hook: "today",
            value: "Stand-up at 10 · Design review at 2",
            wiring: "Google Calendar: today's events",
            everyMinutes: 120,
            critterId: "pip",
            setAtMs: 0,
          },
        ]}
      />,
    );
    const card = screen.getByRole("region", { name: "Calendar" });

    expect(card).toHaveTextContent("Stand-up at 10 · Design review at 2");
    expect(card).toHaveTextContent("Google Calendar: today's events");
    expect(card).toHaveTextContent("looked up again every 2 hours");
    expect(
      screen.getByRole("button", { name: `Ask Pip to wire up again "What's on today"` }),
    ).toBeInTheDocument();
  });

  it("says when a crib has no critter with an agent to ask", () => {
    render(<Harness agent={false} />);

    expect(screen.queryByRole("button", { name: /^Ask/ })).not.toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Calendar" })).toHaveTextContent(
      "Only a critter with an agent can wire a hook up",
    );
  });

  it("says what turned a treasure up, rather than anything to wire", () => {
    render(
      <Harness
        piece={{ id: "garden-gnome", kind: "garden-gnome", at: { x: 2, z: 4 }, rotation: 0 }}
      />,
    );

    const card = screen.getByRole("region", { name: "Garden gnome" });

    expect(card).toHaveTextContent("A gnome in a pointed hat, keeping an eye on things");
    expect(factOf("Found with")).toBe("10 tasks done");
    expect(card).not.toHaveTextContent("acorns");
    expect(screen.queryByRole("button", { name: /^Ask/ })).not.toBeInTheDocument();
  });

  it("hangs a plain piece's shop tag: what it's for, who's in it and what it's worth", () => {
    render(<Harness piece={bed} using={["pip"]} />);

    expect(screen.getByRole("region", { name: "Bed" })).toHaveTextContent(furnitureSpecs.bed.blurb);
    expect(factOf("Good for")).toBe("a nap, when a critter's tired");
    expect(factOf("Room for")).toBe("1 critter");
    expect(factOf("Here now")).toBe("Pip");
    expect(factOf("Worth")).toBe(`${costOf("bed")} acorns, all back if it's put away`);
  });

  it("says nobody's in a piece nobody's using, and leaves seats off a piece with none", () => {
    const { unmount } = render(<Harness piece={bed} />);

    expect(factOf("Here now")).toBe("Nobody");
    unmount();

    render(<Harness piece={rug} />);

    expect(screen.queryByText("Here now")).not.toBeInTheDocument();
    expect(screen.queryByText("Good for")).not.toBeInTheDocument();
    expect(factOf("Worth")).toMatch(/acorns/);
  });

  it("opens a fridge to show what's on its shelves, and sends you shopping to fill it", () => {
    const onShop = vi.fn();

    render(<Harness larder={{ milk: 2, eggs: 1, bread: 3 }} onShop={onShop} piece={fridge} />);

    const inside = screen.getByRole("group", { name: "Inside the fridge" });

    expect(inside).toContainElement(screen.getByRole("listitem", { name: "Milk, 2" }));
    expect(inside).toContainElement(screen.getByRole("listitem", { name: "Eggs, 1" }));
    expect(screen.queryByRole("listitem", { name: /Bread/ })).not.toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Fridge" })).toHaveTextContent(
      "3 of 30 groceries kept cold.",
    );
    expect(factOf("Keeps")).toBe("Up to 30 groceries, kept cold");
    expect(factOf("Good for")).toBe("taking out what goes in a meal");

    fireEvent.click(screen.getByRole("button", { name: "Order groceries" }));

    expect(onShop).toHaveBeenCalled();
  });

  it("says what a kitchen piece is for, and who's at it", () => {
    render(<Harness piece={stove} using={["pip"]} />);

    expect(factOf("Good for")).toBe("frying, boiling and simmering");
    expect(factOf("Here now")).toBe("Pip");
  });

  it("says whose tools critters use at a piece, and who's there using one", () => {
    render(<Harness piece={{ ...bed, kind: "bookshelf" }} using={["pip"]} />);

    expect(factOf("Plugins")).toBe("For reading and research");
    expect(factOf("Room for")).toBe("2 critters");
    expect(factOf("Here now")).toBe("Pip");
  });

  it("closes", () => {
    render(<Harness piece={rug} />);

    fireEvent.click(screen.getByRole("button", { name: "Close the Rug's card" }));

    expect(screen.queryByRole("region", { name: "Rug" })).not.toBeInTheDocument();
  });

  it("writes a kanban board out in full, lane by lane, with whose agent is on each card", () => {
    const card = { furnitureId: "kanban", note: "", critterId: null, order: 0 };

    render(
      <Harness
        boards={{
          layouts: [
            {
              furnitureId: "kanban",
              columns: ["To do", "Done"],
              lanes: ["Web", "CLI"],
              keptIn: null,
              setAtMs: 1,
            },
          ],
          cards: [
            {
              ...card,
              id: "c1",
              title: "Ship the shop",
              column: "To do",
              lane: "Web",
              note: "Before Friday",
            },
            {
              ...card,
              id: "c2",
              title: "Fix the login",
              column: "Done",
              lane: "CLI",
              critterId: "pip",
            },
          ],
        }}
        piece={{ id: "kanban", kind: "kanban-board", at: { x: 0, z: 4 }, rotation: 0 }}
      />,
    );

    const card1 = screen.getByRole("list", { name: "Web, To do" });

    expect(card1).toHaveTextContent("Ship the shop");
    expect(card1).toHaveTextContent("Before Friday");
    expect(screen.getByRole("list", { name: "CLI, Done" })).toHaveTextContent(
      "Fix the loginPip is on it",
    );
    expect(screen.getByRole("list", { name: "Web, Done" })).toBeEmptyDOMElement();
    expect(screen.getByText(/Critters' agents keep this board/)).toBeInTheDocument();
    expect(screen.queryByText(/to wire up/)).not.toBeInTheDocument();
  });

  it("says a board nobody has written on is waiting for cards", () => {
    render(
      <Harness piece={{ id: "kanban", kind: "kanban-board", at: { x: 0, z: 4 }, rotation: 0 }} />,
    );

    expect(screen.getByText("No cards yet, in To do, Doing, Done.")).toBeInTheDocument();
  });

  it("asks a critter to keep a board somewhere else, by its address", async () => {
    const onQueue = vi.fn(async () => {});
    const kanban: PlacedFurniture = {
      id: "kanban",
      kind: "kanban-board",
      at: { x: 0, z: 4 },
      rotation: 0,
    };

    render(<Harness onQueue={onQueue} piece={kanban} />);

    expect(screen.getByText("Kept in the crib")).toBeInTheDocument();

    const address = screen.getByRole("textbox", { name: "Keep it somewhere else, such as Notion" });

    fireEvent.click(screen.getByRole("button", { name: "Ask Pip to keep it there" }));

    expect(
      await screen.findByText("Paste its web address, such as a Notion page's link."),
    ).toBeInTheDocument();
    expect(onQueue).not.toHaveBeenCalled();

    fireEvent.change(address, { target: { value: "https://www.notion.so/Roadmap" } });
    fireEvent.click(screen.getByRole("button", { name: "Ask Pip to keep it there" }));

    expect(onQueue).toHaveBeenCalledWith(
      expect.any(String),
      keepElsewhereTitle("kanban", "https://www.notion.so/Roadmap"),
    );
  });

  it("links a copied board to where it's kept, says how, and asks for a copy again", async () => {
    const onQueue = vi.fn(async () => {});

    render(
      <Harness
        boards={{
          layouts: [
            {
              furnitureId: "kanban",
              columns: ["To do"],
              lanes: [],
              keptIn: {
                where: "https://www.notion.so/team/Roadmap-1234",
                wiring: "Notion: the Roadmap database, by Status",
                everyMinutes: 120,
                critterId: "pip",
              },
              setAtMs: 1,
            },
          ],
          cards: [],
        }}
        onQueue={onQueue}
        piece={{ id: "kanban", kind: "kanban-board", at: { x: 0, z: 4 }, rotation: 0 }}
      />,
    );

    expect(screen.getByRole("link", { name: "www.notion.so" })).toHaveAttribute(
      "href",
      "https://www.notion.so/team/Roadmap-1234",
    );
    expect(screen.getByText("Notion: the Roadmap database, by Status")).toBeInTheDocument();
    expect(screen.getByText("Copied by Pip, again every 2 hours")).toBeInTheDocument();
    expect(screen.getByText("It's changed where it's kept, then copied here.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Ask Pip to copy it again" }));

    expect(onQueue).toHaveBeenCalledWith(expect.any(String), copyAgainTitle("kanban"));
  });

  it("says when the crib turned the task down", async () => {
    render(<Harness onQueue={async () => Promise.reject(new Error("denied"))} />);

    fireEvent.click(screen.getByRole("button", { name: /^Ask Pip/ }));

    expect(await screen.findByText("That didn't save. Try again.")).toBeInTheDocument();
  });
});
