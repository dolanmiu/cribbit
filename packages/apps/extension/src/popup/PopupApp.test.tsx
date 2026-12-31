import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { RunningCrib } from "@punktown/crib";
import type { CribListing } from "@punktown/crib/firestore";
import { sampleCrib, sampleRunner } from "@punktown/crib/testing/sampleCrib";
import { olderTaskDefaults } from "@punktown/models";

import { PopupApp } from "./PopupApp";
import type { Account, PopupBackend } from "./popupBackend";

import "@testing-library/jest-dom/vitest";

const pip: Account = { uid: "pip-uid" };

const listing = (overrides: Partial<CribListing> = {}): CribListing => ({
  cribId: "crib-1",
  role: "owner",
  joinedAtMs: 1,
  name: "Mossbell Meadow",
  ownerName: "Pip",
  ...overrides,
});

/** The sample crib, with Clover asking from a computer that beat just now and Pip on a task. */
const askingCrib = (): RunningCrib => {
  const crib = sampleCrib();

  return {
    ...crib,
    runners: [sampleRunner()],
    critters: crib.critters.map((critter) =>
      critter.id === "clover"
        ? {
            ...critter,
            runner: "runner-1",
            question: {
              id: "q1",
              action: "Run npm test",
              detail: null,
              canOnce: true,
              canAlways: true,
              answer: null,
            },
          }
        : critter,
    ),
    tasks: [
      {
        id: "t1",
        critterId: "pip",
        title: "Tidy the docs",
        state: "active",
        order: 0,
        updatedAtMs: 0,
        ...olderTaskDefaults,
      },
    ],
  };
};

type FakeOptions = {
  readonly account?: Account | null;
  readonly cribs?: readonly CribListing[];
  readonly kept?: string | null;
  /** Each crib by id, or `"failed"` for one that can't be read. */
  readonly opened?: Readonly<Record<string, RunningCrib | "failed">>;
};

/** A backend over the cribs given, signed in as Pip unless told otherwise. */
const fakeBackend = ({
  account = pip,
  cribs = [listing()],
  kept = null,
  opened = { "crib-1": askingCrib() },
}: FakeOptions = {}) => {
  return {
    watchAccount: vi.fn((onChange: (account: Account | null) => void) => {
      onChange(account);

      return () => {};
    }),
    signIn: vi.fn(async () => {}),
    signOut: vi.fn(async () => {}),
    listCribs: vi.fn(async () => cribs),
    chosenCrib: vi.fn(async () => kept),
    chooseCrib: vi.fn(async () => {}),
    watchCrib: vi.fn(
      (cribId: string, onChange: (crib: RunningCrib) => void, onError: (e: unknown) => void) => {
        const crib = opened[cribId];

        if (crib === "failed" || crib === undefined) {
          onError(new Error("permission-denied"));
        } else {
          onChange(crib);
        }

        return () => {};
      },
    ),
    queueTask: vi.fn(async () => {}),
    reviewTask: vi.fn(async () => true),
    answerQuestion: vi.fn(async () => {}),
    showWaiting: vi.fn(),
    openMeadow: vi.fn(),
  } satisfies PopupBackend;
};

/** The list item of the critter called `name`, whose button starts with its name. */
const critterRow = (name: string): HTMLElement => {
  const row = screen
    .getAllByRole("listitem")
    .find((item) => within(item).queryByRole("button", { name: new RegExp(`^${name}`) }));

  if (row === undefined) {
    throw new Error(`No critter called ${name} is listed.`);
  }

  return row;
};

describe("PopupApp", () => {
  it("asks someone signed out to sign in through the web app", async () => {
    const backend = fakeBackend({ account: null });
    const user = userEvent.setup();
    render(<PopupApp backend={backend} />);

    expect(screen.getByRole("heading", { name: "Your town, from the toolbar" })).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Continue with Google" }));

    expect(backend.signIn).toHaveBeenCalledOnce();
    await vi.waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("Finish signing in on the page"),
    );
  });

  it("shows each critter with what it's doing and its task, and counts who's waiting", async () => {
    const backend = fakeBackend();
    render(<PopupApp backend={backend} />);

    expect(await screen.findByText("1 waiting on you")).toBeVisible();
    expect(screen.getByRole("heading", { name: "Mossbell Meadow" })).toBeVisible();
    expect(within(critterRow("Pip")).getByText("Working")).toBeVisible();
    expect(within(critterRow("Pip")).getByText("Tidy the docs")).toBeVisible();
    expect(within(critterRow("Clover")).getByText("Needs you")).toBeVisible();
    expect(within(critterRow("Bramble")).getByText("Done")).toBeVisible();
    expect(within(critterRow("Bramble")).getByText("Nothing queued")).toBeVisible();
    await vi.waitFor(() => expect(backend.showWaiting).toHaveBeenLastCalledWith(1));
  });

  it("sends the answer chosen to the critter asking", async () => {
    const backend = fakeBackend();
    const user = userEvent.setup();
    render(<PopupApp backend={backend} />);

    const clover = await vi.waitFor(() => critterRow("Clover"));

    expect(within(clover).getByText("Run npm test")).toBeVisible();

    await user.click(within(clover).getByRole("button", { name: "Allow once" }));

    expect(backend.answerQuestion).toHaveBeenCalledWith(
      "crib-1",
      "clover",
      "q1",
      "once",
      "pip-uid",
    );
  });

  it("brings a critter's finished work to look over, and sends it back first in its queue", async () => {
    const crib = askingCrib();
    const backend = fakeBackend({
      opened: {
        "crib-1": {
          ...crib,
          tasks: [
            ...crib.tasks,
            {
              ...crib.tasks[0],
              id: "t0",
              title: "Fix the flaky test",
              state: "done",
              report: "Gave it a fixed clock.",
            },
          ],
        },
      },
    });
    const user = userEvent.setup();
    render(<PopupApp backend={backend} />);

    expect(await screen.findByText("2 waiting on you")).toBeVisible();

    const pipsRow = critterRow("Pip");

    expect(within(pipsRow).getByRole("region", { name: "Pip finished" })).toBeVisible();
    expect(within(pipsRow).getByText("Gave it a fixed clock.")).toBeVisible();

    await user.click(within(pipsRow).getByRole("button", { name: "Send back" }));
    await user.type(
      within(pipsRow).getByRole("textbox", { name: "What's left to do?" }),
      "Cover Windows too",
    );
    await user.click(within(pipsRow).getByRole("button", { name: "Send back" }));

    expect(backend.reviewTask).toHaveBeenCalledWith("crib-1", "t0", {
      verdict: "returned",
      uid: "pip-uid",
      followUp: { id: expect.any(String), title: "Cover Windows too", order: 1 },
    });
  });

  it("gives a critter work at the back of its queue", async () => {
    const backend = fakeBackend();
    const user = userEvent.setup();
    render(<PopupApp backend={backend} />);

    await user.click(await screen.findByRole("button", { name: /^Pip/ }));
    await user.type(screen.getByRole("textbox", { name: "New task for Pip" }), "Fix the tests");
    await user.selectOptions(screen.getByRole("combobox", { name: "Agent" }), "Codex");
    await user.click(screen.getByRole("checkbox", { name: "Just look into it, changing nothing" }));
    await user.click(screen.getByRole("button", { name: "Queue" }));

    expect(backend.queueTask).toHaveBeenCalledWith("crib-1", {
      id: expect.any(String),
      critterId: "pip",
      title: "Fix the tests",
      order: 1,
      createdBy: "pip-uid",
      agent: "codex",
      scout: true,
      pullRequest: false,
    });
  });

  it("opens the town chosen last, and another when it's picked", async () => {
    const backend = fakeBackend({
      cribs: [listing(), listing({ cribId: "crib-2", role: "player", ownerName: "Rowan" })],
      kept: "crib-2",
      opened: { "crib-1": askingCrib(), "crib-2": { ...sampleCrib(), cribId: "crib-2" } },
    });
    const user = userEvent.setup();
    render(<PopupApp backend={backend} />);

    expect(await screen.findByText("Nobody's waiting on you")).toBeVisible();

    const crib = screen.getByRole("combobox", { name: "Town" });

    expect(crib).toHaveValue("crib-2");
    expect(screen.getByRole("option", { name: "Mossbell Meadow · Rowan's" })).toBeInTheDocument();

    await user.selectOptions(crib, "crib-1");

    expect(backend.chooseCrib).toHaveBeenCalledWith("crib-1");
    expect(backend.watchCrib).toHaveBeenLastCalledWith(
      "crib-1",
      expect.any(Function),
      expect.any(Function),
    );
    expect(await screen.findByText("1 waiting on you")).toBeVisible();
  });

  it("opens the first town, and keeps it, when the one chosen last is gone", async () => {
    const backend = fakeBackend({ kept: "a-crib-they-left" });
    render(<PopupApp backend={backend} />);

    expect(await screen.findByRole("heading", { name: "Mossbell Meadow" })).toBeVisible();
    expect(backend.chooseCrib).toHaveBeenCalledWith("crib-1");
  });

  it("points someone in no town yet to the meadow", async () => {
    const backend = fakeBackend({ cribs: [] });
    const user = userEvent.setup();
    render(<PopupApp backend={backend} />);

    expect(await screen.findByText(/You're not in a town yet/)).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Open the meadow" }));

    expect(backend.openMeadow).toHaveBeenCalledOnce();
    expect(backend.watchCrib).not.toHaveBeenCalled();
  });

  it("says so when the town can't be read", async () => {
    render(<PopupApp backend={fakeBackend({ opened: {} })} />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Your town didn't open.");
  });

  it("signs out", async () => {
    const backend = fakeBackend();
    const user = userEvent.setup();
    render(<PopupApp backend={backend} />);

    await user.click(await screen.findByRole("button", { name: "Sign out" }));

    expect(backend.signOut).toHaveBeenCalledOnce();
  });
});
