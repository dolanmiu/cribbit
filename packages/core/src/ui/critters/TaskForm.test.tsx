import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { TaskForm } from "./TaskForm";

import "@testing-library/jest-dom/vitest";

describe("TaskForm", () => {
  it("queues the task typed, and clears the field for the next", async () => {
    const onQueue = vi.fn(async () => {});
    const user = userEvent.setup();
    render(<TaskForm critterName="Bramble" onQueue={onQueue} />);

    expect(screen.getByRole("button", { name: "Queue" })).toBeDisabled();

    await user.type(screen.getByRole("textbox", { name: "New task for Bramble" }), "  Tidy up ");
    await user.click(screen.getByRole("button", { name: "Queue" }));

    expect(onQueue).toHaveBeenCalledWith("Tidy up");
    expect(screen.getByRole("textbox", { name: "New task for Bramble" })).toHaveValue("");
    expect(await screen.findByText("Added to Bramble's queue.")).toBeInTheDocument();
  });

  it("offers to tell the critter's agent now only while it's at work", async () => {
    const onTell = vi.fn(async () => true);
    const user = userEvent.setup();
    const { rerender } = render(<TaskForm critterName="Bramble" onQueue={vi.fn()} />);

    expect(screen.queryByRole("button", { name: "Tell now" })).toBeNull();

    rerender(<TaskForm critterName="Bramble" onQueue={vi.fn()} onTell={onTell} />);
    await user.type(screen.getByRole("textbox", { name: "New task for Bramble" }), "Use v2");
    await user.click(screen.getByRole("button", { name: "Tell now" }));

    expect(onTell).toHaveBeenCalledWith("Use v2");
    expect(await screen.findByText("Told Bramble's agent.")).toBeInTheDocument();
  });

  it("gives the words back when the task doesn't save", async () => {
    const user = userEvent.setup();
    render(
      <TaskForm
        critterName="Bramble"
        onQueue={vi.fn(async () => Promise.reject(new Error("refused")))}
      />,
    );

    await user.type(screen.getByRole("textbox", { name: "New task for Bramble" }), "Tidy up");
    await user.click(screen.getByRole("button", { name: "Queue" }));

    expect(await screen.findByText("That task didn't save. Try again.")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "New task for Bramble" })).toHaveValue("Tidy up");
  });
});
