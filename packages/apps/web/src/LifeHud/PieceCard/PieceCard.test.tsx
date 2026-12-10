import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { type Boards, furnitureSpecs, wireUpTitle } from "@cribbit/crib";
import type { StoredHook } from "@cribbit/crib/firestore";

import type { InhabitedCrib } from "../../crib/cribSnapshot";
import { useSampleCrib } from "../../crib/sampleCrib.test-utils";
import type { PlacedFurniture } from "../../furniture/footprint";
import { PieceCard } from "./PieceCard";

const calendar: PlacedFurniture = {
  id: "cal-1",
  kind: "calendar",
  at: { x: 1, z: 4 },
  rotation: 0,
};
const rug: PlacedFurniture = { id: "rug-1", kind: "rug", at: { x: 2, z: 4 }, rotation: 0 };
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
  onQueue,
}: {
  piece?: PlacedFurniture;
  hooks?: readonly StoredHook[];
  boards?: Boards;
  agent?: boolean;
  onQueue?: (critterId: string, title: string) => Promise<void>;
}) => {
  const meadow = useSampleCrib();
  const [closed, setClosed] = useState(false);
  const shown = boards === undefined ? meadow.crib : { ...meadow.crib, boards };
  const crib = agent ? withAgent(shown, hooks) : shown;

  return closed ? null : (
    <PieceCard
      crib={crib}
      onClose={() => setClosed(true)}
      onQueue={onQueue ?? meadow.queueTask}
      piece={piece}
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

  it("says a piece with no hooks has nothing to wire, and closes", () => {
    render(<Harness piece={rug} />);

    expect(screen.getByRole("region", { name: "Rug" })).toHaveTextContent("Nothing on the Rug");

    fireEvent.click(screen.getByRole("button", { name: "Close the Rug's card" }));

    expect(screen.queryByRole("region", { name: "Rug" })).not.toBeInTheDocument();
  });

  it("writes a kanban board out in full, lane by lane, with whose agent is on each card", () => {
    const card = { furnitureId: "kanban", note: "", critterId: null, order: 0 };

    render(
      <Harness
        boards={{
          layouts: [{ furnitureId: "kanban", columns: ["To do", "Done"], lanes: ["Web", "CLI"] }],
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

  it("says when the crib turned the task down", async () => {
    render(<Harness onQueue={async () => Promise.reject(new Error("denied"))} />);

    fireEvent.click(screen.getByRole("button", { name: /^Ask Pip/ }));

    expect(await screen.findByText("That didn't save. Try again.")).toBeInTheDocument();
  });
});
