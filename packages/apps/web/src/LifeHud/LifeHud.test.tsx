import { act, fireEvent, render, screen } from "@testing-library/react";
import { type ComponentProps, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Tallies } from "@cribbit/crib";
import { bareHome, type HomePlan, type PlacedFurniture } from "@cribbit/crib/ground";

import { AccountProvider } from "../account/AccountContext";
import { pip } from "../account/fakeAccounts.test-utils";
import type { BuildTool } from "../building/tools/buildTools";
import { useSampleCrib } from "../crib/sampleCrib.test-utils";
import type { HeldPiece } from "../furniture/buyMode";
import { LifeHud } from "./LifeHud";
import type { HudMode } from "./ModeSwitch/ModeSwitch";

type HarnessProps = Pick<ComponentProps<typeof LifeHud>, "panStatus"> & {
  onRecentre?: () => void;
  buildNote?: string;
  /** A piece clicked in the meadow before the tray is looked at. */
  piece?: PlacedFurniture;
  /** A finished task whose flower was clicked before the tray is looked at. */
  flowerTask?: string;
  /** A critter clicked in the meadow before the tray is looked at. */
  critterId?: string;
  /** A pet clicked in the meadow before the tray is looked at. */
  petId?: string;
  /** What the household has called its crib, if not the name it was founded with. */
  cribName?: string;
  /** What the crib holds, if not its starting acorns. */
  acorns?: number;
  /** What the household has built, if not the sample crib's own. */
  home?: HomePlan;
  /** What the crib has counted towards its treasures, if not nothing. */
  tallies?: Tallies;
};

/** Owns the mode and tool the way the stage does, so switching behaves as in the app. */
const Harness = ({
  panStatus,
  onRecentre = vi.fn(),
  buildNote,
  piece,
  flowerTask,
  critterId,
  petId,
  cribName,
  acorns,
  home,
  tallies,
}: HarnessProps) => {
  const [chosen, setChosen] = useState<PlacedFurniture | null>(piece ?? null);
  const [flower, setFlower] = useState<string | null>(flowerTask ?? null);
  const [critter, setCritter] = useState<string | null>(critterId ?? null);
  const [mode, setMode] = useState<HudMode>("live");
  const [tool, setTool] = useState<BuildTool>("build");
  const [held, setHeld] = useState<HeldPiece | null>(null);
  const sample = useSampleCrib();
  const meadow = {
    ...sample,
    crib: {
      ...sample.crib,
      name: cribName ?? sample.crib.name,
      home: home ?? sample.crib.home,
      purse: acorns === undefined ? sample.crib.purse : { acorns, stored: true },
      tallies: tallies ?? sample.crib.tallies,
    },
  };

  return (
    <AccountProvider value={{ account: pip, signOut: vi.fn(), mayHost: async () => false }}>
      <LifeHud
        meadow={meadow}
        build={{
          tool,
          note: buildNote ?? `Using the ${tool} tool`,
          shape: "house",
          paint: "cream",
          chooseTool: setTool,
          chooseShape: vi.fn(),
          choosePaint: vi.fn(),
          canUndo: false,
          canRedo: false,
          undo: vi.fn(),
          redo: vi.fn(),
          sound: { on: true, toggle: vi.fn() },
        }}
        buy={{
          held,
          note: held === null ? "Pick something" : `Holding the ${held.kind}`,
          choose: (kind) => setHeld({ kind, rotation: 0, id: null }),
          turn: vi.fn(),
          putAway: () => setHeld(null),
          floor: 0,
          topFloor: 0,
          goToFloor: vi.fn(),
        }}
        mode={mode}
        onModeChange={setMode}
        onRecentre={onRecentre}
        panStatus={panStatus}
        chosen={{
          piece: chosen,
          using: [],
          flower,
          pet: petId ?? null,
          critter,
          chooseCritter: (critterId) => {
            setChosen(null);
            setFlower(null);
            setCritter(critterId);
          },
          close: () => {
            setChosen(null);
            setFlower(null);
          },
        }}
      />
    </AccountProvider>
  );
};

afterEach(() => {
  vi.useRealTimers();
});

describe("LifeHud", () => {
  it("names the place, keeps quiet while the camera is still, and centres it on request", () => {
    const onRecentre = vi.fn();
    render(<Harness onRecentre={onRecentre} panStatus="idle" />);

    expect(screen.getByRole("heading", { name: "Mossbell Meadow" })).toBeInTheDocument();
    expect(screen.queryByText(/sample data|WASD/)).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toBeEmptyDOMElement();

    fireEvent.click(screen.getByRole("button", { name: "Recentre camera" }));
    expect(onRecentre).toHaveBeenCalledOnce();
  });

  it("names the crib as the household called it", () => {
    render(<Harness cribName="Willow Bank" panStatus="idle" />);

    expect(screen.getByRole("heading", { name: "Willow Bank" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Mossbell Meadow" })).not.toBeInTheDocument();
  });

  it("opens the grocery shop and the pet shop from the tray", async () => {
    render(<Harness panStatus="idle" />);

    fireEvent.click(screen.getByRole("button", { name: "Visit the pet shop" }));

    expect(await screen.findByRole("dialog", { name: "Pondweed & Paws" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Close the pet shop" }));
    fireEvent.click(screen.getByRole("button", { name: "Order groceries" }));

    expect(await screen.findByRole("dialog", { name: "Mossbell Market" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: "Pondweed & Paws" })).not.toBeInTheDocument();
  });

  it("brings a pet home from the pet shop, and raises its card once it's clicked", async () => {
    render(<Harness panStatus="idle" petId="pet-1" />);

    // Until the pet comes home, a pet clicked earlier leaves the critter's card up.
    expect(screen.queryByRole("region", { name: "Mochi" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Visit the pet shop" }));
    fireEvent.click(await screen.findByRole("button", { name: "Choose the Ginger cat" }));
    fireEvent.click(screen.getByRole("button", { name: "Adopt Mochi" }));

    expect(
      await screen.findByText("Mochi is home! Get some cat food in from the Pet food aisle."),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Close the pet shop" }));

    expect(await screen.findByRole("region", { name: "Mochi" })).toHaveTextContent("Ginger cat");
  });

  it("opens the options dialog from the tray", async () => {
    render(<Harness panStatus="idle" />);

    fireEvent.click(screen.getByRole("button", { name: "Options" }));

    expect(await screen.findByRole("dialog", { name: "Options" })).toBeInTheDocument();
  });

  it("raises the build palette in Build mode and reports the build note", () => {
    render(<Harness panStatus="idle" />);

    fireEvent.click(screen.getByRole("button", { name: "Build" }));
    expect(screen.getByRole("status")).toHaveTextContent("Using the build tool");

    fireEvent.click(screen.getByRole("button", { name: "Path" }));
    expect(screen.getByRole("status")).toHaveTextContent("Using the path tool");

    fireEvent.click(screen.getByRole("button", { name: "Live" }));
    expect(screen.queryByRole("group", { name: "Build tools" })).not.toBeInTheDocument();
  });

  it("says how to start while it's all sea, until there's land or something else is up", () => {
    const { rerender } = render(<Harness home={bareHome} panStatus="idle" />);

    expect(screen.getByRole("status")).toHaveTextContent(
      "It's all sea so far. Pick Build to raise some land",
    );

    rerender(
      <Harness
        home={{ ...bareHome, town: { ...bareHome.town, land: { 7: true } } }}
        panStatus="idle"
      />,
    );

    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("raises the catalogue in Buy mode, an aisle at a time, and reports what's in hand", () => {
    render(<Harness panStatus="idle" />);

    fireEvent.click(screen.getByRole("button", { name: "Buy" }));
    expect(screen.getByRole("region", { name: "Furniture to buy" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Pick something");
    expect(screen.getByRole("button", { name: "Bookshelf, 30 acorns" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Bed/ })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Home" }));
    fireEvent.click(screen.getByRole("button", { name: "Bed, 40 acorns" }));
    expect(screen.getByRole("button", { name: "Bed, 40 acorns" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("status")).toHaveTextContent("Holding the bed");

    fireEvent.click(screen.getByRole("button", { name: "Put back" }));
    expect(screen.getByRole("status")).toHaveTextContent("Pick something");

    fireEvent.click(screen.getByRole("button", { name: "Live" }));
    expect(screen.queryByRole("region", { name: "Furniture to buy" })).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("keeps the crib's acorns beside the clock, and prices every piece against them", () => {
    render(<Harness acorns={35} panStatus="idle" />);

    expect(screen.getByText((_text, element) => element?.className === "purse")).toHaveTextContent(
      "35 acorns",
    );

    fireEvent.click(screen.getByRole("button", { name: "Buy" }));

    expect(screen.getByRole("region", { name: "Furniture to buy" })).toHaveTextContent(
      "Each task done earns 10 acorns",
    );
    expect(screen.getByRole("button", { name: "Bookshelf, 30 acorns" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Kanban board, 40 acorns, 5 more than the crib has" }),
    ).toBeInTheDocument();
  });

  it("raises the selected critter's needs in Live mode only", () => {
    render(<Harness panStatus="idle" />);

    expect(screen.getByRole("region", { name: "Pip's needs" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Clover, needs you" }));
    expect(screen.getByRole("region", { name: "Clover's needs" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Build" }));
    expect(screen.queryByRole("region", { name: "Clover's needs" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Live" }));
    expect(screen.getByRole("region", { name: "Clover's needs" })).toBeInTheDocument();
  });

  it("raises a clicked piece's card in place of the critter's, until a critter is chosen", () => {
    render(
      <Harness
        panStatus="idle"
        piece={{ id: "cal-1", kind: "calendar", at: { x: 1, z: 4 }, rotation: 0 }}
      />,
    );

    expect(screen.getByRole("region", { name: "Calendar" })).toHaveTextContent("What's on today");
    expect(screen.queryByRole("region", { name: "Pip's needs" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Clover, needs you" }));

    expect(screen.queryByRole("region", { name: "Calendar" })).not.toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Clover's needs" })).toBeInTheDocument();
  });

  it("raises the card of a critter picked in the meadow, and marks it in the roster", () => {
    render(<Harness critterId="clover" panStatus="idle" />);

    expect(screen.getByRole("region", { name: "Clover's needs" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Clover, needs you" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("raises a finished task's flower card in place of the critter's", () => {
    render(<Harness flowerTask="bramble-task" panStatus="idle" />);

    expect(screen.getByRole("region", { name: "Finished the test sweep" })).toHaveTextContent(
      "Bramble finished it today.",
    );

    fireEvent.click(screen.getByRole("button", { name: "Close the flower's card" }));

    expect(screen.getByRole("region", { name: "Pip's needs" })).toBeInTheDocument();
  });

  it("keeps showing tasks as the selection moves down the household", () => {
    render(<Harness panStatus="idle" />);

    fireEvent.click(screen.getByRole("tab", { name: /^Tasks/ }));
    fireEvent.click(screen.getByRole("button", { name: "Clover, needs you" }));

    expect(screen.getByRole("region", { name: "Clover's tasks" })).toHaveTextContent(
      "Waiting on your review",
    );
  });

  it("drains needs with the meadow clock and holds them while it is paused", () => {
    vi.useFakeTimers();
    render(<Harness panStatus="idle" />);

    const hunger = screen.getByRole("meter", { name: "Hunger" });
    expect(hunger).toHaveAttribute("aria-valuenow", "64");

    // A working critter's hunger drains at 10 an hour, and play runs a meadow hour a minute.
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(hunger).toHaveAttribute("aria-valuenow", "54");

    fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(hunger).toHaveAttribute("aria-valuenow", "54");
  });

  it("flags a critter in the roster once it runs low on a need", () => {
    vi.useFakeTimers();
    render(<Harness panStatus="idle" />);

    expect(screen.getByRole("button", { name: "Clover, needs you" })).toBeInTheDocument();

    // Waiting on a review, Clover's social need drains at 8 an hour and starts at 33.
    act(() => {
      vi.advanceTimersByTime(25_000);
    });
    expect(
      screen.getByRole("button", { name: "Clover, needs you, getting lonely" }),
    ).toBeInTheDocument();
  });

  it("says who found a treasure as it turns up, for a while", () => {
    vi.useFakeTimers();
    const { rerender } = render(<Harness panStatus="idle" />);

    expect(screen.getByRole("status")).toBeEmptyDOMElement();

    rerender(
      <Harness
        panStatus="idle"
        tallies={{
          done: 1,
          lookedOver: 0,
          last: { kind: "done", taskId: "clover-task" },
          stored: true,
        }}
      />,
    );

    expect(screen.getByRole("status")).toHaveTextContent(
      "Clover found a watering can! Put it out from Buy, under Treasures.",
    );

    act(() => {
      vi.advanceTimersByTime(12_000);
    });

    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("puts camera feedback ahead of the mode note", () => {
    const { rerender } = render(<Harness panStatus="idle" />);

    fireEvent.click(screen.getByRole("button", { name: "Build" }));
    rerender(<Harness panStatus="panning" />);
    expect(screen.getByRole("status")).toHaveTextContent("Camera panning");

    rerender(<Harness panStatus="centred" />);
    expect(screen.getByRole("status")).toHaveTextContent("Camera centred");
  });
});
