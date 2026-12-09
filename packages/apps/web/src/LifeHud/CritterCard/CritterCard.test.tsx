import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { AccountProvider } from "../../account/AccountContext";
import { pip } from "../../account/fakeAccounts.test-utils";
import type { InhabitedCrib, OpenCrib } from "../../crib/cribSnapshot";
import { sampleCrib, sampleRunner, useSampleCrib } from "../../crib/sampleCrib.test-utils";
import { findCritter } from "../../critters/critter";
import { sampleCritters } from "../../critters/sampleCritters";
import { CritterCard } from "./CritterCard";

type HarnessProps = {
  critterId?: string;
  crib?: InhabitedCrib;
  queueTask?: OpenCrib["queueTask"];
};

/** The card over a sample crib whose task writes land at once, as Firestore's listener brings them. */
const Harness = ({ critterId = "pip", crib, queueTask }: HarnessProps) => {
  const meadow = useSampleCrib();

  return (
    <AccountProvider value={{ account: pip, signOut: vi.fn(), mayHost: async () => false }}>
      <CritterCard
        crib={crib ?? meadow.crib}
        critter={findCritter(sampleCritters, critterId)}
        onQueue={queueTask ?? meadow.queueTask}
        onWithdraw={meadow.withdrawTask}
      />
    </AccountProvider>
  );
};

const openTasks = () => {
  fireEvent.click(screen.getByRole("tab", { name: /^Tasks/ }));

  return screen.getByRole("region", { name: "Pip's tasks" });
};

const queue = (title: string) => {
  fireEvent.change(screen.getByRole("textbox", { name: "New task for Pip" }), {
    target: { value: title },
  });
  fireEvent.click(screen.getByRole("button", { name: "Queue" }));
};

describe("CritterCard", () => {
  it("shows the critter's needs, and its tasks on the other tab", () => {
    render(<Harness />);

    expect(screen.getByRole("region", { name: "Pip's needs" })).toBeInTheDocument();
    expect(screen.getAllByRole("meter")).toHaveLength(6);

    const tasks = openTasks();

    expect(within(tasks).getByRole("listitem")).toHaveTextContent("Tidying up the READMEWorking");
    expect(tasks).toHaveTextContent("A sample critter, so no agent picks these up");
    expect(screen.queryAllByRole("meter")).toHaveLength(0);
  });

  it("queues a task for the critter, to wait behind the one in hand", async () => {
    render(<Harness />);
    openTasks();

    expect(screen.getByRole("button", { name: "Queue" })).toBeDisabled();
    queue("  Fix the flaky test ");

    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "Tidying up the READMEWorking",
      "Fix the flaky testWaiting",
    ]);
    expect(screen.getByRole("textbox", { name: "New task for Pip" })).toHaveValue("");
    expect(await screen.findByText("Added to Pip's queue.")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Tasks, 2 open" })).toBeInTheDocument();
  });

  it("keeps the words when the task doesn't save", async () => {
    render(<Harness queueTask={vi.fn(async () => Promise.reject(new Error("offline")))} />);
    openTasks();

    queue("Fix the flaky test");

    expect(await screen.findByText("That task didn't save. Try again.")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "New task for Pip" })).toHaveValue(
      "Fix the flaky test",
    );
  });

  it("takes back a task no agent has started, but not one under way", () => {
    render(<Harness />);
    openTasks();
    queue("Fix the flaky test");

    expect(screen.queryByRole("button", { name: 'Take back "Tidying up the README"' })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: 'Take back "Fix the flaky test"' }));

    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "Tidying up the READMEWorking",
    ]);
  });

  it("says where a checkout critter's agent runs", () => {
    const crib = sampleCrib();
    const terminal = sampleRunner({ id: "terminal", kind: "cli", home: "checkout" });

    render(
      <Harness
        crib={{
          ...crib,
          runners: [terminal],
          critters: [
            { ...crib.critters[0], home: "checkout", runner: "terminal" },
            ...crib.critters.slice(1),
          ],
        }}
      />,
    );

    expect(openTasks()).toHaveTextContent("In your terminal");
  });

  it("says when a critter has nothing to do", () => {
    const crib = sampleCrib();

    render(<Harness crib={{ ...crib, tasks: [] }} />);

    expect(screen.getByRole("tab", { name: "Tasks" })).toBeInTheDocument();
    expect(openTasks()).toHaveTextContent("Nothing queued yet.");
  });
});
