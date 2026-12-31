import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  mendViewTitle,
  rebuildViewTitle,
  showViewTitle,
  type StoredView,
  type StoredViewReading,
} from "@punktown/crib";
import type { StoredPlugin } from "@punktown/crib/firestore";
import type { PlacedFurniture } from "@punktown/crib/ground";
import { sampleViews } from "@punktown/crib/testing/sampleViews";
import { readView, viewSpec } from "@punktown/crib/views";

import type { InhabitedCrib, PieceViews } from "../../../crib/cribSnapshot";
import { householdAt } from "../../../crib/householdAt";
import { sampleCrib } from "../../../crib/sampleCrib.test-utils";
import { PieceCard } from "../PieceCard";

// Loaded ahead, since the card fetches it only once it's needed, which a busy machine makes a wait.
import "./PieceView";

const board = {
  id: "board-1",
  kind: "kanban-board",
  at: { x: 1, z: 4 },
  rotation: 0,
} as const satisfies PlacedFurniture;

const trello: StoredPlugin = {
  id: "plugin-1",
  name: "Trello",
  url: "https://mcp.trello.example/mcp",
  piece: "kanban-board",
  addedAtMs: 1,
};
const rail: StoredPlugin = { ...trello, id: "plugin-2", name: "Rail", piece: "bookshelf" };

/** Sees whatever it's asked to watch at once, as if scrolled to it. */
class EagerIntersectionObserver {
  readonly #see: (entries: { isIntersecting: boolean }[]) => void;

  constructor(see: (entries: { isIntersecting: boolean }[]) => void) {
    this.#see = see;
  }

  observe() {
    this.#see([{ isIntersecting: true }]);
  }

  disconnect() {}
}

beforeEach(() => {
  vi.stubGlobal("IntersectionObserver", EagerIntersectionObserver);
});

/** One of the sample views as Pip built it, and its reading as Pip's computer took it. */
const built = async (name: keyof typeof sampleViews, more: Partial<StoredViewReading> = {}) => {
  const spec = viewSpec.parse(sampleViews[name].spec);
  const taken = await readView(spec, sampleViews[name].answers(new Date()));
  const view: StoredView = {
    furnitureId: board.id,
    recipe: JSON.stringify(spec),
    asked: "Every card, by its list",
    critterId: "pip",
    builtBy: "uid-1",
    builtAtMs: Date.now(),
  };
  const reading: StoredViewReading = {
    blocks: JSON.stringify(taken.state === "read" ? taken.blocks : []),
    trouble: null,
    problem: null,
    readAtMs: Date.now(),
    triedAtMs: Date.now(),
    mendAskedAtMs: null,
    ...more,
  };

  return { view, reading };
};

/** The board's card in a crib where Pip has an agent, running unless told otherwise. */
const open = ({
  view,
  reading = null,
  runner = "runner-1",
  ...more
}: {
  view?: StoredView;
  reading?: StoredViewReading | null;
  runner?: string | null;
} & Partial<Pick<InhabitedCrib, "plugins" | "tasks" | "boards">> = {}) => {
  const sample = sampleCrib();
  const [pip, ...others] = sample.critters;
  const crib: InhabitedCrib = {
    ...sample,
    furniture: [board],
    tasks: [],
    ...more,
    views: view === undefined ? [] : [view],
    critters: [{ ...pip, id: "pip", name: "Pip", home: "burrow", runner }, ...others],
  };
  let report: (reading: StoredViewReading | null) => void = () => {};
  const stop = vi.fn();
  const views = {
    follow: vi.fn<PieceViews["follow"]>((_id, onChange) => {
      report = onChange;
      onChange(reading);

      return stop;
    }),
    ask: vi.fn<PieceViews["ask"]>(async () => null),
    takeDown: vi.fn<PieceViews["takeDown"]>(async () => {}),
  };
  const onQueue = vi.fn(async () => {});
  const onClose = vi.fn();
  const { unmount } = render(
    <PieceCard
      crib={crib}
      household={householdAt(crib, 0)}
      minute={0}
      onClose={onClose}
      onKeepTank={vi.fn()}
      onPetShop={vi.fn()}
      onPlant={vi.fn()}
      onQueue={onQueue}
      onSend={vi.fn()}
      onShop={vi.fn()}
      onTakeOutPlant={vi.fn()}
      piece={board}
      sender="pip"
      views={views}
    />,
  );

  return {
    unmount,
    views,
    stop,
    onQueue,
    onClose,
    read: (next: StoredViewReading) => act(() => report(next)),
  };
};

const press = (name: string | RegExp) => userEvent.click(screen.getByRole("button", { name }));

describe("a piece's view", () => {
  it("draws what its critter built from its last reading, and follows it only while open", async () => {
    const { view, reading } = await built("board");
    const { views, stop, unmount, onClose } = open({ view, reading });

    expect(await screen.findByRole("heading", { name: "Household board" })).toBeInTheDocument();
    expect(screen.getByText("From Trello")).toBeInTheDocument();
    expect(screen.getByText("Pip built this to show: Every card, by its list")).toBeVisible();
    expect(await screen.findByText(/^Read just now, next at/)).toBeInTheDocument();
    // An empty board of the crib's own stays out of the way of it.
    expect(screen.queryByText("Kept in the town")).not.toBeInTheDocument();
    expect(views.follow).toHaveBeenCalledTimes(1);

    await press("Close");
    expect(onClose).toHaveBeenCalled();
    unmount();
    expect(stop).toHaveBeenCalled();
  });

  it("has the critter's computer read it again, and says so when it can't", async () => {
    const { view, reading } = await built("board");
    const { views, onQueue } = open({ view, reading });

    await screen.findByRole("heading", { name: "Household board" });
    views.ask.mockRejectedValue(new Error("The computer that reads this didn't answer."));
    await press("Refresh");

    expect(views.ask).toHaveBeenCalledWith(view, null);
    expect(await screen.findByText(/didn't answer/)).toBeInTheDocument();
    expect(onQueue).not.toHaveBeenCalled();
  });

  it("asks its critter to build it again at a click, or to show something else", async () => {
    const { view, reading } = await built("board");
    const { onQueue } = open({ view, reading });

    await screen.findByRole("heading", { name: "Household board" });
    await press("Build again");
    expect(onQueue).toHaveBeenLastCalledWith("pip", rebuildViewTitle(board, view.asked));

    await press("Change what it shows");

    const words = screen.getByRole("textbox", { name: "What should it show?" });

    expect(words).toHaveValue(view.asked);
    await userEvent.clear(words);
    await press("Ask Pip to build it");
    expect(screen.getByText("Say what it should show.")).toBeInTheDocument();
    await userEvent.type(words, "Only what's due this week");
    await press("Ask Pip to build it");
    expect(onQueue).toHaveBeenLastCalledWith(
      "pip",
      rebuildViewTitle(board, "Only what's due this week"),
    );
  });

  it("keeps the last good reading when its service changes, and has its critter mend it", async () => {
    const { view, reading } = await built("board");
    const { onQueue, read } = open({ view, reading });

    await screen.findByRole("heading", { name: "Household board" });

    const cards = screen.getAllByRole("listitem").length;

    read({ ...reading, trouble: "changed", problem: "cards › name is missing" });
    expect(screen.getByRole("alert")).toHaveTextContent("cards › name is missing");
    expect(screen.getAllByRole("listitem")).toHaveLength(cards);

    await press("Ask Pip to fix it");
    expect(onQueue).toHaveBeenCalledWith("pip", mendViewTitle(board));
  });

  it("says who's building it, and that nobody can read it with that computer closed", async () => {
    const { view, reading } = await built("board");
    const [task] = sampleCrib().tasks;
    const mending = { ...task, critterId: "pip", title: mendViewTitle(board) };
    const { unmount } = open({ view, reading, tasks: [{ ...mending, state: "active" }] });

    expect(await screen.findByText("Pip is building this view")).toBeInTheDocument();
    unmount();

    open({ view, reading, runner: null });
    expect(await screen.findByText(/Pip’s computer is closed/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Refresh" })).toBeDisabled();
  });

  it("comes down for everyone only once someone's sure", async () => {
    const { view, reading } = await built("board");
    const { views } = open({ view, reading });

    await screen.findByRole("heading", { name: "Household board" });
    await press("Take it down");
    expect(views.takeDown).not.toHaveBeenCalled();
    await press("Keep it");
    await press("Take it down");
    await press("Take it down");
    expect(views.takeDown).toHaveBeenCalledWith(view);
  });

  it("asks for older messages from the critter's computer as a chat's read back", async () => {
    const { view, reading } = await built("chat");
    const { views } = open({ view, reading });

    await waitFor(() => expect(views.ask).toHaveBeenCalledWith(view, expect.any(String)));
    // Its fake computer has no page to give, which the chat says without losing what it has.
    expect(await screen.findByRole("button", { name: /Try again/ })).toBeInTheDocument();
  });

  it("leaves what the town keeps there under it, and says when it can't be drawn here", async () => {
    const { view, reading } = await built("board");
    const card = {
      id: "card-1",
      furnitureId: board.id,
      title: "Buy a stamp",
      note: "",
      column: "To do",
      lane: "",
      critterId: null,
      order: 0,
    };
    const { unmount } = open({
      view,
      reading,
      boards: { layouts: [], cards: [card] } as unknown as InhabitedCrib["boards"],
    });

    expect(await screen.findByRole("heading", { name: "Household board" })).toBeInTheDocument();
    expect(screen.getByText("Kept in the town")).toBeInTheDocument();
    unmount();

    open({ view: { ...view, recipe: `{"title":"From next year"}` }, reading });
    expect(await screen.findByText(/newer version of PunkTown/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Close the Kanban board's card" })).toBeVisible();
  });
});

describe("asking for a view", () => {
  const form = () => within(screen.getByRole("region", { name: "Show a plugin here" }));

  it("offers the plugins critters can use, from the piece's own, and says who's on it", async () => {
    const { onQueue, unmount } = open({ plugins: [rail, trello] });
    const from = form().getByRole("combobox", { name: "From" });

    expect(from).toHaveDisplayValue("Trello");
    await userEvent.type(form().getByRole("textbox"), "Every card");
    await press("Ask Pip to build it");
    expect(onQueue).toHaveBeenCalledWith("pip", showViewTitle("Trello", board, "Every card"));
    unmount();

    const [task] = sampleCrib().tasks;
    const title = showViewTitle("Trello", board, "Every card");

    open({ plugins: [trello], tasks: [{ ...task, critterId: "pip", title, state: "queued" }] });
    expect(form().getByText("Pip is on it.")).toBeInTheDocument();
  });

  it("says what's needed first in a town with no plugins", () => {
    open();
    expect(form().getByText(/Add a plugin in Options, such as Google Calendar/)).toBeVisible();
  });
});
