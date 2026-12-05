import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { TooltipProvider } from "@cribbit/core/ui/components/tooltip";

import { sampleAgents } from "../sampleAgents";
import { AgentRoster } from "./AgentRoster";

function renderRoster() {
  render(
    <TooltipProvider>
      <AgentRoster agents={sampleAgents} />
    </TooltipProvider>,
  );
}

describe("AgentRoster", () => {
  it("shows the first agent's task until another portrait is picked", () => {
    renderRoster();

    expect(screen.getByRole("button", { name: "Pip, working" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByText("Tidying up the README")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Clover, needs you" }));

    expect(screen.getByText("Clover")).toBeInTheDocument();
    expect(screen.getByText("Needs you")).toBeInTheDocument();
    expect(screen.getByText("Waiting on your review")).toBeInTheDocument();
    expect(screen.queryByText("Tidying up the README")).not.toBeInTheDocument();
  });

  it("keeps someone selected when the active portrait is pressed again", () => {
    renderRoster();

    const bramble = screen.getByRole("button", { name: "Bramble, done" });
    fireEvent.click(bramble);
    fireEvent.click(bramble);

    expect(bramble).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Finished the test sweep")).toBeInTheDocument();
  });
});
