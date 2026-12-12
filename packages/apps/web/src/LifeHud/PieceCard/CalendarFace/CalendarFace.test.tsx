import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { faceRow } from "../faceRow.test-utils";
import { CalendarFace } from "./CalendarFace";

const pip = [{ id: "pip", name: "Pip" }];

describe("CalendarFace", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 8, 9));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows today's page, with what's on written on it", () => {
    render(
      <CalendarFace
        askers={pip}
        onAsk={vi.fn()}
        row={faceRow("What's on today", "Stand-up at 10")}
      />,
    );

    const page = screen.getByRole("figure", { name: "The page for Tuesday 8 December" });

    expect(page).toHaveTextContent("December");
    expect(page).toHaveTextContent("8");
    expect(page).toHaveTextContent("Stand-up at 10");
    expect(screen.getByText("Wired by hand")).toBeInTheDocument();
  });

  it("says when nothing's on, and when nothing's wired up yet", () => {
    const { rerender } = render(
      <CalendarFace askers={pip} onAsk={vi.fn()} row={faceRow("What's on today", "  ")} />,
    );

    expect(screen.getByRole("figure")).toHaveTextContent("Nothing on today.");

    rerender(<CalendarFace askers={pip} onAsk={vi.fn()} row={faceRow("What's on today")} />);

    expect(screen.getByRole("figure")).toHaveTextContent(
      "Nothing wired up yet. Wire it up to something.",
    );
  });

  it("asks a critter's agent to wire it up", () => {
    const onAsk = vi.fn(async () => {});

    render(<CalendarFace askers={pip} onAsk={onAsk} row={faceRow("What's on today")} />);
    fireEvent.click(screen.getByRole("button", { name: `Ask Pip to wire up "What's on today"` }));

    expect(onAsk).toHaveBeenCalledWith("pip");
  });
});
