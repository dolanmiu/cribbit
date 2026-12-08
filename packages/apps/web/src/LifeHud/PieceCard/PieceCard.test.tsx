import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { furnitureSpecs, wireUpTitle } from "@cribbit/crib";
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
  agent = true,
  onQueue,
}: {
  piece?: PlacedFurniture;
  hooks?: readonly StoredHook[];
  agent?: boolean;
  onQueue?: (critterId: string, title: string) => Promise<void>;
}) => {
  const meadow = useSampleCrib();
  const [closed, setClosed] = useState(false);
  const crib = agent ? withAgent(meadow.crib, hooks) : meadow.crib;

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

  it("says when the crib turned the task down", async () => {
    render(<Harness onQueue={async () => Promise.reject(new Error("denied"))} />);

    fireEvent.click(screen.getByRole("button", { name: /^Ask Pip/ }));

    expect(await screen.findByText("That didn't save. Try again.")).toBeInTheDocument();
  });
});
