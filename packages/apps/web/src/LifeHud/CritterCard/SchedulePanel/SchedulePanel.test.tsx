import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ownTimeZone, type ScheduleEdit, type StoredSchedule } from "@punktown/crib";

import { AccountProvider } from "../../../account/AccountContext";
import { pip } from "../../../account/fakeAccounts.test-utils";
import type { InhabitedCrib } from "../../../crib/cribSnapshot";
import { sampleCrib, sampleRunner } from "../../../crib/sampleCrib.test-utils";
import { findCritter } from "../../../critters/critter";
import { sampleCritters } from "../../../critters/sampleCritters";
import { SchedulePanel } from "./SchedulePanel";

const set: StoredSchedule = {
  critterId: "pip",
  shifts: [
    {
      id: "calendar",
      days: ["mon", "tue", "wed", "thu", "fri"],
      times: [8 * 60],
      task: "Say what's on today",
      startedAtMs: 0,
    },
  ],
  ask: null,
  timeZone: "Asia/Tokyo",
  writtenBy: pip.uid,
};

/** The sample crib with Pip living in a checkout that `runner` runs, keeping to `schedules`. */
const cribOf = (
  schedules: readonly StoredSchedule[] = [],
  runner: { uid: string; displayName: string } | null = pip,
): InhabitedCrib => {
  const crib = sampleCrib();
  const [first, ...rest] = crib.critters;

  return {
    ...crib,
    schedules,
    runners:
      runner === null
        ? []
        : [
            sampleRunner({
              id: "terminal",
              kind: "cli",
              home: "checkout",
              uid: runner.uid,
              displayName: runner.displayName,
            }),
          ],
    critters: [{ ...first, home: "checkout", runner: runner && "terminal" }, ...rest],
  };
};

const show = (
  crib: InhabitedCrib,
  onEdit = vi.fn<(edit: ScheduleEdit) => Promise<void>>(async () => {}),
) => {
  render(
    <AccountProvider value={{ account: pip, signOut: vi.fn(), mayHost: async () => false }}>
      <SchedulePanel crib={crib} critter={findCritter(sampleCritters, "pip")} onEdit={onEdit} />
    </AccountProvider>,
  );

  return onEdit;
};

const field = () => screen.getByRole("textbox", { name: "When Pip should work, and what at" });

const ask = (text: string): void => {
  fireEvent.change(field(), { target: { value: text } });
  fireEvent.click(screen.getByRole("button", { name: "Set" }));
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  // Nine in the evening in Tokyo on a Wednesday.
  vi.setSystemTime(Date.parse("2026-12-23T12:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("SchedulePanel", () => {
  it("takes when a critter should work in anyone's words, with times where they are", () => {
    const onEdit = show(cribOf());

    expect(
      screen.getByText("No schedule yet, so Pip only works when it's given a task."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Set" })).toBeDisabled();

    ask("  Weekdays at 8, say what's on ");

    expect(onEdit).toHaveBeenCalledExactlyOnceWith({
      kind: "ask",
      id: expect.any(String),
      text: "Weekdays at 8, say what's on",
      timeZone: ownTimeZone(),
    });
    expect(field()).toHaveValue("");
  });

  it("lists what its agent understood, when it's next at work and whose times those are", () => {
    const onEdit = show(cribOf([set]));
    const shifts = within(screen.getByRole("list", { name: "Pip's shifts" }));

    expect(shifts.getByText("Weekdays at 08:00")).toBeInTheDocument();
    expect(shifts.getByText("Say what's on today")).toBeInTheDocument();
    expect(
      screen.getByText("Next at work tomorrow at 08:00. Times are in Tokyo."),
    ).toBeInTheDocument();

    fireEvent.click(shifts.getByRole("button", { name: 'Remove "Say what\'s on today"' }));
    expect(onEdit).toHaveBeenCalledWith({ kind: "removeShift", shiftId: "calendar" });
  });

  it("shows what was asked while its agent works it out, to take back", () => {
    const onEdit = show(
      cribOf([{ ...set, ask: { id: "a", text: "Make it 9 instead", problem: null } }]),
    );

    expect(screen.getByText("Pip is working out the times…")).toBeInTheDocument();
    expect(screen.getByText("“Make it 9 instead”")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Take back what you asked" }));
    expect(onEdit).toHaveBeenCalledWith({ kind: "dropAsk" });
  });

  it("says why its agent couldn't", () => {
    show(cribOf([{ ...set, ask: { id: "a", text: "Soon", problem: "When should I start?" } }]));

    expect(screen.getByText("When should I start?")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Put this away" })).toBeInTheDocument();
  });

  it("gives the words back when they didn't save", async () => {
    show(
      cribOf(),
      vi.fn(() => Promise.reject(new Error("offline"))),
    );
    ask("Weekdays at 8");

    await waitFor(() => expect(field()).toHaveValue("Weekdays at 8"));
    expect(screen.getByText("That didn't save. Try again.")).toBeInTheDocument();
  });

  it("lets everyone else read it, and says whose it is to change", () => {
    show(cribOf([{ ...set, writtenBy: "wren" }], { uid: "wren", displayName: "Wren" }));

    expect(screen.getByText("Say what's on today")).toBeInTheDocument();
    expect(screen.getByText(/runs on Wren's computer, so only they can/)).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("says that work waits while its computer is off, and still lets its person change it", () => {
    show(cribOf([{ ...set, ask: { id: "a", text: "Fridays too", problem: null } }], null));

    expect(
      screen.getByText(/isn't running, so anything it misses starts once/),
    ).toBeInTheDocument();
    expect(screen.getByText("Pip will work this out once it's running.")).toBeInTheDocument();
    expect(field()).toBeInTheDocument();
  });

  it("has nothing to set for a sample critter, which has no agent", () => {
    show(sampleCrib());

    expect(screen.getByText(/A sample critter/)).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });
});
