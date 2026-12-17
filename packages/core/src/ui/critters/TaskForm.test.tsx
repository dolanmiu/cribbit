import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { type TaskAsks, TaskForm } from "./TaskForm";

import "@testing-library/jest-dom/vitest";

describe("TaskForm", () => {
  it("queues the task typed, and clears the field for the next", async () => {
    const onQueue = vi.fn(async () => {});
    const user = userEvent.setup();
    render(<TaskForm critterName="Bramble" onQueue={onQueue} />);

    expect(screen.getByRole("button", { name: "Queue" })).toBeDisabled();

    await user.type(screen.getByRole("textbox", { name: "New task for Bramble" }), "  Tidy up ");
    await user.click(screen.getByRole("button", { name: "Queue" }));

    expect(onQueue).toHaveBeenCalledWith("Tidy up", {
      agent: null,
      scout: false,
      pullRequest: false,
    });
    expect(screen.getByRole("textbox", { name: "New task for Bramble" })).toHaveValue("");
    expect(await screen.findByText("Added to Bramble's queue.")).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Agent" })).toBeNull();
  });

  it("asks for the agent chosen, keeping it chosen for the next task", async () => {
    const onQueue = vi.fn(async () => {});
    const user = userEvent.setup();
    const agents = [
      { id: "claude", label: "Claude" },
      { id: "qwen", label: "Qwen Code" },
    ];
    render(<TaskForm agents={agents} critterName="Bramble" onQueue={onQueue} />);
    const agent = screen.getByRole("combobox", { name: "Agent" });
    const field = screen.getByRole("textbox", { name: "New task for Bramble" });

    expect(agent).toHaveDisplayValue("Bramble's own");

    await user.selectOptions(agent, "Qwen Code");
    await user.type(field, "Rename a variable");
    await user.click(screen.getByRole("button", { name: "Queue" }));
    await user.type(field, "Rename another");
    await user.click(screen.getByRole("button", { name: "Queue" }));
    await user.selectOptions(agent, "Bramble's own");
    await user.type(field, "Redesign the schema");
    await user.click(screen.getByRole("button", { name: "Queue" }));

    expect(onQueue.mock.calls).toEqual([
      ["Rename a variable", { agent: "qwen", scout: false, pullRequest: false }],
      ["Rename another", { agent: "qwen", scout: false, pullRequest: false }],
      ["Redesign the schema", { agent: null, scout: false, pullRequest: false }],
    ]);
  });

  it("asks a question to look into for one task, keeping the choice if it doesn't save", async () => {
    const onQueue = vi
      .fn<(title: string) => Promise<void>>()
      .mockRejectedValueOnce(new Error("denied"))
      .mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<TaskForm critterName="Bramble" onQueue={onQueue} />);
    const looking = screen.getByRole("checkbox", { name: "Just look into it, changing nothing" });
    const field = screen.getByRole("textbox", { name: "New task for Bramble" });

    await user.click(looking);
    await user.type(field, "Why is the build slow?");
    await user.click(screen.getByRole("button", { name: "Queue" }));

    expect(await screen.findByText("That task didn't save. Try again.")).toBeInTheDocument();
    expect(looking).toBeChecked();

    await user.click(screen.getByRole("button", { name: "Queue" }));

    expect(await screen.findByText("Added to Bramble's queue.")).toBeInTheDocument();
    expect(looking).not.toBeChecked();
    expect(onQueue).toHaveBeenLastCalledWith("Why is the build slow?", {
      agent: null,
      scout: true,
      pullRequest: false,
    });
  });

  it("asks for pull requests until told otherwise, but never for a question to look into", async () => {
    const onQueue = vi.fn<(title: string, asks: TaskAsks) => Promise<void>>(async () => {});
    const user = userEvent.setup();
    render(<TaskForm critterName="Bramble" onQueue={onQueue} />);
    const pullRequest = screen.getByRole("checkbox", {
      name: "Open a pull request when it's done",
    });
    const looking = screen.getByRole("checkbox", { name: "Just look into it, changing nothing" });
    const field = screen.getByRole("textbox", { name: "New task for Bramble" });
    const queue = async (title: string) => {
      await user.type(field, title);
      await user.click(screen.getByRole("button", { name: "Queue" }));
      await screen.findByText("Added to Bramble's queue.");
    };

    await user.click(pullRequest);
    await queue("Tidy the README");
    await user.click(looking);

    expect(pullRequest).toBeDisabled();
    expect(pullRequest).not.toBeChecked();

    await queue("Why is the build slow?");
    await queue("Fix the typo");

    expect(onQueue.mock.calls.map(([title, asks]) => [title, asks.pullRequest])).toEqual([
      ["Tidy the README", true],
      ["Why is the build slow?", false],
      ["Fix the typo", true],
    ]);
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
