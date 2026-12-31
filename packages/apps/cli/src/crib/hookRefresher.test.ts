// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  type Boards,
  copyAgainTitle,
  copySheetAgainTitle,
  furnitureSpecs,
  lookAgainTitle,
  type RunningCrib,
  type Sheet,
} from "@punktown/crib";
import type { Furnishings, NewTask } from "@punktown/crib/firestore";
import { sampleCrib } from "@punktown/crib/testing/sampleCrib";

import { startHookRefresher } from "./hookRefresher";

const hour = 60 * 60_000;
const pip = sampleCrib().critters.find(({ name }) => name === "Pip")?.id ?? "pip";

/** The calendar, its `today` wired by Pip at noon to be looked up again hourly. */
const furnished: Furnishings = {
  furniture: [{ id: "cal-1", kind: "calendar", at: { x: 0, z: 4 }, rotation: 0 }],
  hooks: [
    {
      furnitureId: "cal-1",
      hook: "today",
      value: "Stand-up at 10",
      wiring: "Google Calendar",
      everyMinutes: 60,
      critterId: pip,
      setAtMs: 12 * hour,
    },
  ],
};
const lookAgain = lookAgainTitle("calendar", furnitureSpecs.calendar.hooks[0], "cal-1");

/** The sample crib with this terminal's runner holding Pip. */
const heldCrib = (runner: string | null = "runner-1"): RunningCrib => {
  const crib = sampleCrib();

  return {
    ...crib,
    critters: crib.critters.map((critter) =>
      critter.id === pip ? { ...critter, runner } : critter,
    ),
  };
};

const start = (crib: RunningCrib = heldCrib()) => {
  const queued: NewTask[] = [];
  let report: (furnishings: Furnishings) => void = () => {};
  let reportBoards: (boards: Boards) => void = () => {};
  let reportSheets: (sheets: Sheet[]) => void = () => {};
  const stopWatching = vi.fn();
  const refresher = startHookRefresher({
    cribId: "crib-1",
    critterId: pip,
    uid: "uid-1",
    runnerId: "runner-1",
    watch: (_cribId, onChange) => {
      report = onChange;
      return stopWatching;
    },
    watchBoards: (_cribId, onChange) => {
      reportBoards = onChange;
      return stopWatching;
    },
    watchSheets: (_cribId, onChange) => {
      reportSheets = onChange;
      return stopWatching;
    },
    queue: async (_cribId, task) => {
      queued.push(task);
    },
    newId: () => `t${queued.length + 1}`,
    now: () => Date.now(),
    lookEveryMs: 60_000,
    onError: (error) => {
      throw error;
    },
  });

  refresher.look(crib);

  return {
    refresher,
    queued,
    report: (next: Furnishings) => report(next),
    reportBoards: (next: Boards) => reportBoards(next),
    reportSheets: (next: Sheet[]) => reportSheets(next),
    stopWatching,
  };
};

beforeEach(() => {
  vi.useFakeTimers({ now: 12.5 * hour });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("startHookRefresher", () => {
  it("queues the critter's agent a task to look a hook up again once its time comes", () => {
    const { queued, report } = start();

    report(furnished);

    expect(queued).toEqual([]);

    vi.advanceTimersByTime(0.5 * hour);

    expect(queued).toEqual([
      { id: "t1", critterId: pip, title: lookAgain, order: expect.any(Number), createdBy: "uid-1" },
    ]);
  });

  it("asks once an interval, even when the agent didn't manage to set it", () => {
    const { queued, report } = start();

    report(furnished);
    vi.advanceTimersByTime(0.5 * hour);
    vi.advanceTimersByTime(0.5 * hour);

    expect(queued).toHaveLength(1);

    vi.advanceTimersByTime(0.5 * hour);

    expect(queued).toHaveLength(2);
  });

  it("leaves the asking to whichever runner holds the critter", () => {
    const { queued, report } = start(heldCrib("runner-2"));

    report(furnished);
    vi.advanceTimersByTime(hour);

    expect(queued).toEqual([]);
  });

  it("stops looking when the terminal leaves", () => {
    const { refresher, queued, report, stopWatching } = start();

    report(furnished);
    refresher.stop();
    vi.advanceTimersByTime(2 * hour);

    expect(queued).toEqual([]);
    expect(stopWatching).toHaveBeenCalled();
  });

  it("queues a copy of a board Pip keeps from elsewhere once its time comes, beside the hooks", () => {
    const { queued, report, reportBoards } = start();

    report({
      ...furnished,
      furniture: [
        ...furnished.furniture,
        { id: "kanban", kind: "kanban-board", at: { x: 2, z: 4 }, rotation: 0 },
      ],
    });
    reportBoards({
      layouts: [
        {
          furnitureId: "kanban",
          columns: ["To do"],
          lanes: [],
          keptIn: {
            where: "https://www.notion.so/Roadmap",
            wiring: "Notion",
            everyMinutes: 120,
            critterId: pip,
          },
          setAtMs: 10.5 * hour,
        },
      ],
      cards: [],
    });

    expect(queued.map(({ title }) => title)).toEqual([copyAgainTitle("kanban")]);

    vi.advanceTimersByTime(0.5 * hour);

    expect(queued.map(({ title }) => title)).toEqual([copyAgainTitle("kanban"), lookAgain]);
  });

  it("queues a copy of a note Pip keeps from elsewhere once its time comes", () => {
    const { queued, report, reportSheets } = start();

    report({
      furniture: [{ id: "cabinet", kind: "filing-cabinet", at: { x: 2, z: 4 }, rotation: 0 }],
      hooks: [],
    });
    reportSheets([
      {
        id: "roadmap",
        furnitureId: "cabinet",
        title: "Roadmap",
        text: "Ship the shop",
        keptIn: {
          where: "https://www.notion.so/Roadmap",
          wiring: "Notion",
          everyMinutes: 60,
          critterId: pip,
        },
        critterId: pip,
        writtenAtMs: 11 * hour,
      },
    ]);

    expect(queued.map(({ title }) => title)).toEqual([copySheetAgainTitle("roadmap")]);
  });
});
