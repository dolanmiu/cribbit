import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { pip } from "../../account/fakeAccounts.test-utils";
import type { OpenCrib } from "../../crib/cribSnapshot";
import type { CribStore } from "../../crib/cribStore";
import { createFakeCribs } from "../../crib/fakeCribs.test-utils";
import { sampleCrib } from "../../crib/sampleCrib.test-utils";
import { createFakePeople } from "../../people/fakePeople.test-utils";
import { fakeCribChoice, InMeadow } from "../CribChoice.test-utils";
import { CribGate } from "./CribGate";

vi.mock("@react-three/fiber", async () => {
  const React = await import("react");

  return { Canvas: () => React.createElement("canvas") };
});

vi.mock("../../IsometricRtsDemo", () => ({
  IsometricRtsDemo: ({
    crib,
    setClock,
    editPlan,
    queueTask,
    withdrawTask,
    reviewTask,
  }: OpenCrib) => {
    return (
      <main aria-label="Meadow">
        <p>{crib.critters.map((critter) => critter.name).join(", ")}</p>
        <button onClick={() => setClock({ minute: 600, speed: "pause" })} type="button">
          Pause
        </button>
        <button
          onClick={() => void editPlan({ type: "remove", walls: [], openings: [] })}
          type="button"
        >
          Clear
        </button>
        <button onClick={() => void queueTask("pip", "Fix the flaky test")} type="button">
          Queue
        </button>
        <button onClick={() => withdrawTask("pip-task")} type="button">
          Take back
        </button>
        <button
          onClick={() => void reviewTask("pip-task", "returned", "Cover Windows too")}
          type="button"
        >
          Send back
        </button>
      </main>
    );
  },
}));

const renderGate = (
  cribs: CribStore,
  {
    preferred = null,
    choice = fakeCribChoice(),
  }: { preferred?: string | null; choice?: ReturnType<typeof fakeCribChoice> } = {},
) => {
  const view = render(
    <InMeadow choice={choice}>
      <CribGate cribs={cribs} preferred={preferred} />
    </InMeadow>,
  );

  return { ...view, choice, user: userEvent.setup() };
};

describe("CribGate", () => {
  it("queues a task at the back of the critter's queue, as the signed-in person", async () => {
    const { cribs } = createFakeCribs();
    const { user } = renderGate(cribs);

    await user.click(await screen.findByRole("button", { name: "Queue" }));
    await user.click(screen.getByRole("button", { name: "Take back" }));

    expect(cribs.queue).toHaveBeenCalledWith("crib-1", {
      id: expect.any(String),
      critterId: "pip",
      title: "Fix the flaky test",
      order: 1,
      createdBy: pip.uid,
      agent: null,
      scout: false,
      pullRequest: false,
    });
    expect(cribs.withdraw).toHaveBeenCalledWith("crib-1", "pip-task");
  });

  it("sends work back first in its critter's queue, as the signed-in person", async () => {
    const { cribs } = createFakeCribs();
    const { user } = renderGate(cribs);

    await user.click(await screen.findByRole("button", { name: "Queue" }));
    await user.click(screen.getByRole("button", { name: "Send back" }));

    expect(cribs.review).toHaveBeenCalledWith("crib-1", "pip-task", {
      verdict: "returned",
      uid: pip.uid,
      followUp: { id: expect.any(String), title: "Cover Windows too", order: 0 },
    });
  });

  it("opens the signed-in person's crib before showing the meadow", async () => {
    const { cribs } = createFakeCribs();

    renderGate(cribs);

    expect(screen.getByRole("status")).toHaveTextContent("Opening your crib…");
    expect(await screen.findByText("Pip, Clover, Bramble")).toBeInTheDocument();
    expect(cribs.openCrib).toHaveBeenCalledWith(pip, null);
  });

  it("opens the crib they chose last, while they're still in it", async () => {
    const { cribs } = createFakeCribs();

    renderGate(cribs, { preferred: "clovers-crib" });

    await screen.findByText("Pip, Clover, Bramble");
    expect(cribs.openCrib).toHaveBeenCalledWith(pip, "clovers-crib");
  });

  it("says when they've been taken out of the crib, and sends them on to their own", async () => {
    const { cribs, breakWatch } = createFakeCribs();
    const fake = createFakePeople();
    const choice = fakeCribChoice({ people: fake.people });
    const { user } = renderGate(cribs, { choice });

    await screen.findByText("Pip, Clover, Bramble");
    fake.setCribs([]);
    act(() => breakWatch());

    expect(
      await screen.findByRole("heading", { name: "You're no longer in this crib" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("main", { name: "Meadow" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Go to your crib" }));

    expect(choice.openCrib).toHaveBeenCalledWith(null);
  });

  it("writes the clock and the plan to the open crib, as the signed-in person", async () => {
    const { cribs } = createFakeCribs();
    const { user } = renderGate(cribs);

    await user.click(await screen.findByRole("button", { name: "Pause" }));
    await user.click(screen.getByRole("button", { name: "Clear" }));

    expect(cribs.setClock).toHaveBeenCalledWith("crib-1", { minute: 600, speed: "pause" });
    expect(cribs.editPlan).toHaveBeenCalledWith("crib-1", pip.uid, {
      type: "remove",
      walls: [],
      openings: [],
    });
  });

  it("runs the crib from this tab for as long as the meadow is open", async () => {
    const { cribs } = createFakeCribs();
    const { unmount } = renderGate(cribs);

    await screen.findByText("Pip, Clover, Bramble");

    expect(cribs.perform).toHaveBeenCalledWith(
      "crib-1",
      expect.objectContaining({ uid: pip.uid, kind: "browser" }),
      { type: "join" },
    );

    const runnerId = cribs.perform.mock.calls[0]?.[1].id;
    unmount();

    expect(cribs.stopRunner).toHaveBeenCalledWith("crib-1", runnerId);
  });

  it("keeps the crib's daylight on its owner's own time zone", async () => {
    const { cribs } = createFakeCribs({ ...sampleCrib(), timeZone: null });

    renderGate(cribs);
    // The crib arrives from its watch, so the time zone is saved in an effect
    // React runs after showing it, which can come after the meadow's text.
    await waitFor(() => expect(cribs.setTimeZone).toHaveBeenCalledOnce());
    expect(cribs.setTimeZone).toHaveBeenCalledWith(
      "crib-1",
      Intl.DateTimeFormat().resolvedOptions().timeZone,
    );
  });

  it("leaves the time zone to the owner when another player opens the crib", async () => {
    const { cribs } = createFakeCribs({
      ...sampleCrib(),
      ownerUid: "someone-else",
      timeZone: null,
    });

    renderGate(cribs);
    await screen.findByText("Pip, Clover, Bramble");

    expect(cribs.setTimeZone).not.toHaveBeenCalled();
  });

  it("shows other players' changes as they arrive", async () => {
    const { cribs, change } = createFakeCribs();
    const crib = sampleCrib();

    renderGate(cribs);
    await screen.findByText("Pip, Clover, Bramble");
    act(() => change({ ...crib, critters: [crib.critters[0]] }));

    expect(screen.getByText("Pip")).toBeInTheDocument();
  });

  it("says when the crib can't be opened, or stops being readable", async () => {
    const { cribs, breakWatch } = createFakeCribs();

    renderGate(cribs);
    await screen.findByText("Pip, Clover, Bramble");
    act(() => breakWatch());

    expect(await screen.findByText(/Your crib couldn't be opened\./)).toBeInTheDocument();
  });

  it("says so when the crib could not be founded", async () => {
    const { cribs } = createFakeCribs();
    cribs.openCrib.mockRejectedValueOnce(new Error("unavailable"));

    renderGate(cribs);

    expect(await screen.findByText(/couldn't be opened/)).toBeInTheDocument();
  });

  it("says so when nobody lives in the crib", async () => {
    const { cribs } = createFakeCribs({ ...sampleCrib(), critters: [] });

    renderGate(cribs);

    expect(await screen.findByText("Nobody lives in this crib yet.")).toBeInTheDocument();
  });

  it("reports a clock change that didn't save, and leaves the meadow as it was", async () => {
    const { cribs } = createFakeCribs();
    const failure = new Error("permission-denied");
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    cribs.setClock.mockRejectedValueOnce(failure);
    const { user } = renderGate(cribs);

    await user.click(await screen.findByRole("button", { name: "Pause" }));

    expect(logged).toHaveBeenCalledWith("A change to the crib didn't save.", failure);
    expect(screen.getByText("Pip, Clover, Bramble")).toBeInTheDocument();
    logged.mockRestore();
  });

  it("stops opening the crib once the meadow has closed", async () => {
    const { cribs } = createFakeCribs();
    const { unmount } = renderGate(cribs);

    unmount();
    await cribs.openCrib.mock.results[0].value;

    expect(cribs.watch).not.toHaveBeenCalled();
  });

  it("ignores a crib that fails to open after the meadow has closed", async () => {
    const { cribs } = createFakeCribs();
    let refuse: (error: Error) => void = () => {};
    cribs.openCrib.mockReturnValueOnce(
      new Promise((_resolve, reject) => {
        refuse = reject;
      }),
    );
    const { unmount } = renderGate(cribs);

    unmount();
    await act(async () => refuse(new Error("unavailable")));

    expect(cribs.watch).not.toHaveBeenCalled();
  });
});
