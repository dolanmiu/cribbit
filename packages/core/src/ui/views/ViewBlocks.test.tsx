import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { chatPage, sampleViews } from "@punktown/crib/testing/sampleViews";
import { readView, viewSpec } from "@punktown/crib/views";

import type { FetchOlder } from "./ChatBlock/ChatBlock";
import { ViewBlocks } from "./ViewBlocks";

const now = new Date(2026, 11, 24, 9, 45);

/** A date as the machine running this writes it, whichever way round that is. */
const dated = (day: number, month: "short" | "long" = "short"): string => {
  return new Date(2026, 10, day).toLocaleDateString(undefined, { day: "numeric", month });
};

/** How wide every view is, which jsdom can't lay out for itself. */
let width = 760;

/** Reports `width` once, and never again. */
class SteadyResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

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
  width = 760;
  vi.stubGlobal("ResizeObserver", SteadyResizeObserver);
  vi.stubGlobal("IntersectionObserver", EagerIntersectionObserver);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    () => new DOMRect(0, 0, width, 200),
  );
});

const show = async (name: keyof typeof sampleViews, fetchOlder?: FetchOlder) => {
  const spec = viewSpec.parse(sampleViews[name].spec);
  const reading = await readView(spec, sampleViews[name].answers(now));

  if (reading.state === "broken") {
    throw new Error(reading.problems[0].reason);
  }

  const { rerender } = render(
    <ViewBlocks fetchOlder={fetchOlder} now={now} readings={reading.blocks} spec={spec} />,
  );

  return { rerender, spec, readings: reading.blocks };
};

describe("a calendar", () => {
  it("shows the week, and a month's days open the week they're in", async () => {
    await show("calendar");

    const thursday = screen.getByRole("list", { name: "Thursday" });

    expect(within(thursday).getByText("Stock count")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Month" }));
    await userEvent.click(screen.getByRole("button", { name: `${dated(59, "long")}, 1 event` }));

    expect(
      within(screen.getByRole("list", { name: "Tuesday" })).getByText("Car service"),
    ).toBeInTheDocument();
  });

  it("marks now only while it's among the hours drawn", async () => {
    const { rerender, spec, readings } = await show("calendar");

    expect(screen.getByRole("listitem", { name: /^Now, / })).toBeInTheDocument();

    const early = new Date(now);

    early.setHours(5, 30);
    rerender(<ViewBlocks now={early} readings={readings} spec={spec} />);
    expect(screen.queryByRole("listitem", { name: /^Now, / })).not.toBeInTheDocument();
  });

  it("opens as a list of what's next where a week can't fit", async () => {
    width = 340;
    await show("calendar");

    expect(screen.getByRole("button", { name: "Agenda" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("heading", { name: "Today" })).toBeInTheDocument();
    expect(screen.queryByText("Dentist")).not.toBeInTheDocument();
  });
});

describe("a board", () => {
  it("keeps each card in its column, and says when one is late", async () => {
    await show("board");

    const waiting = within(screen.getByRole("region", { name: "Waiting on others" }));

    expect(waiting.getByText("Refund from the airline")).toBeInTheDocument();
    expect(waiting.getByText(`Was due ${dated(52)}`)).toBeInTheDocument();
  });
});

describe("a table", () => {
  const items = () =>
    screen
      .getAllByRole("row")
      .slice(1)
      .map((row) => within(row).getAllByRole("cell")[0].textContent);

  it("sorts amounts by size, both ways", async () => {
    await show("inventory");
    await userEvent.click(screen.getByRole("button", { name: "Price" }));

    expect(items().slice(0, 2)).toEqual(["Kettle", "Printer"]);

    await userEvent.click(screen.getByRole("button", { name: "Price" }));

    expect(items().slice(0, 2)).toEqual(["Boiler", "Laptop, silver"]);
  });

  it("finds rows by any of their words", async () => {
    await show("inventory");
    await userEvent.type(screen.getByRole("searchbox", { name: "Find in this table" }), "garage");

    expect(items()).toEqual(["Bicycle, green", "Pressure washer"]);
    expect(screen.getByText("2 of 14")).toBeInTheDocument();
  });
});

describe("a chart", () => {
  it("can be read as a table, and with the arrow keys", async () => {
    await show("sales");

    const plot = screen.getByRole("group", { name: /^Sales a day/ });

    plot.focus();
    await userEvent.keyboard("{ArrowLeft}");

    expect(within(plot).getByRole("status")).toHaveTextContent(dated(54));

    await userEvent.click(screen.getAllByRole("button", { name: "Table" })[0]);

    expect(screen.getByRole("row", { name: `${dated(29)} £0` })).toBeInTheDocument();
  });
});

describe("a chat", () => {
  it("brings older messages page by page, until there are none", async () => {
    const spec = viewSpec.parse(sampleViews.chat.spec);
    // Read before it's shown, so the wait below is for the scrolling and not the recipes.
    const pages = await Promise.all(
      [1, 2, 3, 4, 5].map(async (page) => {
        const reading = await readView(spec, { history: chatPage(now, page) });

        if (reading.state === "read" && reading.blocks[0].kind === "chat") {
          return reading.blocks[0].data;
        }

        throw new Error("Unreadable");
      }),
    );
    const fetchOlder = vi.fn<FetchOlder>(async (older) => pages[Number(older) - 1]);

    await show("chat", fetchOlder);

    // Five pages, each drawing the whole chat again, can outlast the usual second on a busy machine.
    await waitFor(
      () => {
        expect(screen.getByText("The start of what’s kept")).toBeInTheDocument();
      },
      { timeout: 4000 },
    );
    expect(fetchOlder.mock.calls.map(([older]) => older)).toEqual(["1", "2", "3", "4", "5"]);
  });

  it("offers to try again when the service won't answer", async () => {
    const fetchOlder = vi.fn<FetchOlder>().mockRejectedValue(new Error("Offline"));

    await show("chat", fetchOlder);
    await userEvent.click(await screen.findByRole("button", { name: /Try again/ }));

    await waitFor(() => {
      expect(fetchOlder).toHaveBeenCalledTimes(2);
    });
  });
});

describe("departures", () => {
  it("leads with the next to leave, and says which are late or cancelled", async () => {
    await show("trains");

    expect(screen.getByText("Leaves in 7 min, via Clapham Junction")).toBeInTheDocument();
    expect(screen.getByRole("row", { name: /10:23 Gatwick Airport.*Cancelled/ })).toBeVisible();
    expect(
      screen.getByRole("row", { name: /10:07 London Waterloo.*Expected 10:16/ }),
    ).toBeVisible();
  });
});

describe("the weather", () => {
  it("shows now and the days ahead", async () => {
    await show("weather");

    expect(screen.getByText("Guildford, feels like 7°")).toBeInTheDocument();
    expect(screen.getAllByRole("img", { name: "Snow" }).length).toBeGreaterThan(0);
  });
});
