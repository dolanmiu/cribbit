import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { AgentQuestion } from "@punktown/models";
import { runnerSettings } from "@punktown/models";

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
  answerQuestion?: OpenCrib["answerQuestion"];
  reviewTask?: OpenCrib["reviewTask"];
  tellTask?: OpenCrib["tellTask"];
  /** When the critter's agent went quiet, if it has. */
  quietSinceMs?: number | null;
};

/** The card over a sample crib whose task writes land at once, as Firestore's listener brings them. */
const Harness = ({
  critterId = "pip",
  crib,
  queueTask,
  answerQuestion,
  reviewTask,
  tellTask,
  quietSinceMs = null,
}: HarnessProps) => {
  const meadow = useSampleCrib();

  return (
    <AccountProvider value={{ account: pip, signOut: vi.fn(), mayHost: async () => false }}>
      <CritterCard
        crib={crib ?? meadow.crib}
        critter={{ ...findCritter(sampleCritters, critterId), quietSinceMs }}
        onAnswer={answerQuestion ?? meadow.answerQuestion}
        onBrief={meadow.writeBrief}
        onSchedule={meadow.editSchedule}
        onFreeWill={meadow.limitFreeWill}
        onMemory={meadow.writeMemory}
        onQueue={queueTask ?? meadow.queueTask}
        onReview={reviewTask ?? meadow.reviewTask}
        onStop={meadow.stopTask}
        onTeam={vi.fn()}
        onUndo={meadow.undoTask}
        onTell={tellTask ?? meadow.tellTask}
        onWithdraw={meadow.withdrawTask}
      />
    </AccountProvider>
  );
};

const asked: AgentQuestion = {
  id: "q1",
  action: "Run npm test",
  detail: null,
  canOnce: true,
  canAlways: false,
  answer: null,
};

/** The sample crib with Pip's agent waiting on `question`, asked by a terminal beating `beatMs` ago. */
const askingCrib = (question: AgentQuestion = asked, beatMs = 0): InhabitedCrib => {
  const crib = sampleCrib();
  const terminal = sampleRunner({
    id: "terminal",
    kind: "cli",
    home: "checkout",
    heartbeatAtMs: Date.now() - beatMs,
  });

  return {
    ...crib,
    runners: [terminal],
    critters: [
      {
        ...crib.critters[0],
        home: "checkout",
        runner: "terminal",
        status: "blocked",
        question,
      },
      ...crib.critters.slice(1),
    ],
  };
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

  it("says what a waiting task is held up by, until that work is done", () => {
    const crib = sampleCrib();
    const theirs = crib.tasks.find((task) => task.critterId !== "pip" && task.state === "active");
    const owner = crib.critters.find((critter) => critter.id === theirs?.critterId);

    if (theirs === undefined || owner === undefined) {
      throw new Error("The sample crib needs another critter at work.");
    }

    const [pipsTask] = crib.tasks;
    const api = {
      ...pipsTask,
      id: "api",
      title: "Update the API",
      state: "queued" as const,
      order: 9,
      after: [theirs.id],
    };
    const { rerender } = render(<Harness crib={{ ...crib, tasks: [...crib.tasks, api] }} />);
    const row = within(openTasks()).getAllByRole("listitem")[1];

    expect(row).toHaveTextContent(`After “${theirs.title}” (${owner.name})Update the APIHeld up`);

    const done = crib.tasks.map((task) =>
      task.id === theirs.id ? { ...task, state: "done" as const } : task,
    );

    rerender(<Harness crib={{ ...crib, tasks: [...done, api] }} />);
    expect(within(openTasks()).getAllByRole("listitem")[1]).toHaveTextContent(
      "Update the APIWaiting",
    );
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

  it("stops work under way, which says so until it has", () => {
    render(<Harness />);
    openTasks();

    fireEvent.click(screen.getByRole("button", { name: 'Stop "Tidying up the README"' }));

    expect(screen.getByRole("listitem")).toHaveTextContent("Tidying up the READMEStopping");
    expect(screen.queryByRole("button", { name: 'Stop "Tidying up the README"' })).toBeNull();
    expect(screen.queryByRole("button", { name: "Tell now" })).toBeNull();
  });

  it("says when the agent at work has gone quiet, and stops its work if asked", () => {
    const quietSinceMs = new Date(2026, 11, 17, 14, 5).getTime();
    const lastSpoke = new Date(quietSinceMs).toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    });
    render(<Harness quietSinceMs={quietSinceMs} />);
    const notice = screen.getByRole("region", { name: "Pip has gone quiet" });

    expect(notice).toHaveTextContent(`Its agent hasn't said anything since ${lastSpoke}.`);

    fireEvent.click(within(notice).getByRole("button", { name: "Stop the work" }));

    expect(screen.queryByRole("region", { name: "Pip has gone quiet" })).toBeNull();
    openTasks();
    expect(screen.getByRole("listitem")).toHaveTextContent("Tidying up the READMEStopping");
  });

  it("says nothing of an agent that hasn't gone quiet", () => {
    render(<Harness />);

    expect(screen.queryByRole("region", { name: /gone quiet/ })).toBeNull();
  });

  it("tells the agent of the work in hand something now, instead of queueing it", async () => {
    const tellTask = vi.fn<OpenCrib["tellTask"]>(async () => true);
    const inHand = sampleCrib().tasks.find(({ title }) => title === "Tidying up the README");
    const field = () => screen.getByRole("textbox", { name: "New task for Pip" });
    const tell = (text: string) => {
      fireEvent.change(field(), { target: { value: text } });
      fireEvent.click(screen.getByRole("button", { name: "Tell now" }));
    };

    render(<Harness tellTask={tellTask} />);
    openTasks();
    tell("Use the fake clock");

    expect(tellTask).toHaveBeenCalledWith(inHand?.id, "Use the fake clock");
    expect(await screen.findByText("Told Pip's agent.")).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(1);

    tellTask.mockResolvedValueOnce(false);
    tell("Leave the tests alone");

    expect(
      await screen.findByText("It's still hearing your last message, or the work just ended."),
    ).toBeInTheDocument();
    expect(field()).toHaveValue("Leave the tests alone");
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

  it("asks for an answer to what the critter's agent is waiting on, whichever view is up", async () => {
    const answerQuestion = vi.fn<OpenCrib["answerQuestion"]>(async () => {});
    const { rerender } = render(<Harness answerQuestion={answerQuestion} crib={askingCrib()} />);
    const prompt = screen.getByRole("region", { name: "Pip needs you" });

    expect(prompt).toHaveTextContent("Its agent wants to: Run npm test");
    expect(within(prompt).queryByRole("button", { name: "Always allow" })).toBeNull();
    openTasks();
    expect(screen.getByRole("region", { name: "Pip needs you" })).toBeInTheDocument();

    fireEvent.click(within(prompt).getByRole("button", { name: "Allow once" }));

    expect(answerQuestion).toHaveBeenCalledWith("pip", "q1", "once");
    await waitFor(() =>
      expect(within(prompt).getByRole("button", { name: "Allow once" })).toBeEnabled(),
    );

    rerender(
      <Harness answerQuestion={answerQuestion} crib={askingCrib({ ...asked, answer: "once" })} />,
    );

    expect(screen.queryByRole("region", { name: "Pip needs you" })).toBeNull();
  });

  it("offers to always allow it only where the agent does", () => {
    render(<Harness crib={askingCrib({ ...asked, canAlways: true })} />);
    const prompt = screen.getByRole("region", { name: "Pip needs you" });

    expect(
      within(prompt)
        .getAllByRole("button")
        .map((button) => button.textContent),
    ).toEqual(["Allow once", "Always allow", "Don't allow"]);
  });

  it("says when an answer doesn't reach the critter", async () => {
    render(
      <Harness
        answerQuestion={vi.fn(async () => Promise.reject(new Error("offline")))}
        crib={askingCrib()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Don't allow" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "That answer didn't reach Pip. Try again.",
    );
  });

  it("asks nothing once the terminal that asked has gone quiet", () => {
    render(<Harness crib={askingCrib(asked, (runnerSettings.staleAfterSeconds + 5) * 1000)} />);

    expect(screen.queryByRole("region", { name: "Pip needs you" })).toBeNull();
  });

  it("brings Pip's finished work to look over, earliest first, with what it left", async () => {
    const reviewTask = vi.fn<OpenCrib["reviewTask"]>(async () => {});
    const crib = sampleCrib();
    const finished = (id: string, updatedAtMs: number, report: string) => ({
      ...crib.tasks[0],
      id,
      title: `Task ${id}`,
      state: "done" as const,
      updatedAtMs,
      report,
    });

    render(
      <Harness
        crib={{
          ...crib,
          tasks: [finished("later", 20, "Did the later one."), finished("sooner", 10, "Did it.")],
          keepsakes: [
            {
              id: "k1",
              taskId: "sooner",
              critterId: "pip",
              title: "The pull request",
              place: "web",
              where: "https://github.com/example/repo/pull/7",
              leftAtMs: 10,
            },
          ],
        }}
        reviewTask={reviewTask}
      />,
    );

    const prompt = screen.getByRole("region", { name: "Pip finished" });

    expect(within(prompt).getByText("Task sooner")).toBeInTheDocument();
    expect(within(prompt).getByText("Did it.")).toBeInTheDocument();
    expect(within(prompt).getByText("1 more to look over")).toBeInTheDocument();
    expect(within(prompt).getByRole("link", { name: "Open on github.com" })).toBeInTheDocument();

    fireEvent.click(within(prompt).getByRole("button", { name: "Looks good" }));

    await waitFor(() => expect(reviewTask).toHaveBeenCalledWith("sooner", "accepted", null));
  });

  it("asks nothing of work nobody needs to look over", () => {
    render(<Harness />);

    expect(screen.queryByRole("region", { name: /finished/ })).toBeNull();
  });

  it("says when a critter has nothing to do", () => {
    const crib = sampleCrib();

    render(<Harness crib={{ ...crib, tasks: [] }} />);

    expect(screen.getByRole("tab", { name: "Tasks" })).toBeInTheDocument();
    expect(openTasks()).toHaveTextContent("Nothing queued yet.");
    expect(screen.queryByRole("button", { name: "Tell now" })).toBeNull();
  });
});
