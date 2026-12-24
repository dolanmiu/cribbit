import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ViewFrame, type ViewState } from "./ViewFrame";

const readAt = new Date(2026, 11, 24, 9, 30);

const show = (state: ViewState, minutesOn = 4) => {
  const acts = { onRefresh: vi.fn(), onRebuild: vi.fn(), onFix: vi.fn() };

  render(
    <ViewFrame
      {...acts}
      builder="Pip"
      everyMinutes={15}
      from="Trello"
      now={new Date(readAt.getTime() + minutesOn * 60_000)}
      readAt={readAt}
      state={state}
      title="Household board"
    >
      The cards
    </ViewFrame>,
  );

  return acts;
};

describe("ViewFrame", () => {
  it("says a service can't be reached, without asking anyone to mend what isn't broken", () => {
    show({ is: "unreachable", reason: "It needs signing in to." });

    expect(screen.getByRole("alert")).toHaveTextContent("Trello couldn’t be reached.");
    expect(screen.getByRole("alert")).toHaveTextContent("It needs signing in to.");
    expect(screen.queryByRole("button", { name: /fix/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Refresh" })).toBeEnabled();
  });

  it("promises no next reading while nobody's computer is there to do it", () => {
    show({ is: "asleep" }, 24 * 60);

    expect(
      screen.getByText(/^Read at 09:30 on .*24.*Pip’s computer is closed/),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Refresh" })).toBeDisabled();
  });

  it("says how fresh the view is, and when it's next read", () => {
    show({ is: "ready" });

    expect(screen.getByText("Read 4 min ago, next at 09:45")).toBeInTheDocument();
  });

  it("names no time gone by for a reading that's late", () => {
    show({ is: "ready" }, 20);

    expect(screen.getByText("Read 20 min ago, due again now")).toBeInTheDocument();
  });

  it("refreshes and builds again when asked, but not while it's busy", async () => {
    const acts = show({ is: "ready" });

    await userEvent.click(screen.getByRole("button", { name: "Refresh" }));
    await userEvent.click(screen.getByRole("button", { name: "Build again" }));

    expect(acts.onRefresh).toHaveBeenCalledOnce();
    expect(acts.onRebuild).toHaveBeenCalledOnce();
  });

  it("can't be asked twice while its agent is building it", () => {
    show({ is: "building", words: "Pip is building this view" });

    expect(screen.getByRole("button", { name: "Refresh" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Build again" })).toBeDisabled();
    expect(screen.getByText("Pip is building this view")).toBeInTheDocument();
  });

  it("keeps the last good reading when it breaks, and offers to have it fixed", async () => {
    const acts = show({ is: "broken", reason: "cards › name is missing", since: readAt });

    expect(screen.getByRole("alert")).toHaveTextContent("Trello changed how it answers.");
    expect(screen.getByRole("alert")).toHaveTextContent("cards › name is missing");
    expect(screen.getByText("The cards")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Ask Pip to fix it" }));

    expect(acts.onFix).toHaveBeenCalledOnce();
  });
});
