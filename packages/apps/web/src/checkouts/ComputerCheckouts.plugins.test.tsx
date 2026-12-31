import { screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { checkoutCritter } from "@punktown/crib";
import { olderTaskDefaults } from "@punktown/models";

import {
  bridge,
  burrow,
  desktopRunner,
  fakeComputer,
  giveBack,
  holding,
  renderCheckouts,
} from "./ComputerCheckouts.test-utils";

const calendar = {
  type: "http" as const,
  name: "Calendar",
  url: "https://mcp.example.com",
  headers: [],
};
const notion = {
  type: "http" as const,
  name: "Notion",
  url: "https://mcp.notion.com",
  headers: [],
};

afterEach(() => {
  window.localStorage.clear();
  giveBack.mockClear();
});

describe("ComputerCheckouts, with the town's plugins", () => {
  it("hands its agent the town's plugins signed in to here, leaving out those that need signing in", async () => {
    const computer = fakeComputer();
    const { home } = await checkoutCritter("machine-a", burrow);
    const signedIn = {
      ...calendar,
      headers: [{ name: "Authorization", value: "Bearer from-the-terminal" }],
    };

    computer.signIntoPlugins.mockResolvedValue({
      servers: [signedIn],
      needSignIn: [notion],
    });
    const { cribs, change, user } = renderCheckouts(computer);

    await user.click(screen.getByRole("button", { name: "Add a checkout…" }));
    await waitFor(() => expect(desktopRunner(cribs, home)).toBeDefined());
    change(
      holding(cribs, home, (crib) => ({
        plugins: [
          { id: "p1", name: "Calendar", url: calendar.url, piece: "letterbox", addedAtMs: 0 },
          { id: "p2", name: "Notion", url: notion.url, piece: "filing-cabinet", addedAtMs: 0 },
        ],
        tasks: [
          ...crib.tasks,
          {
            id: "stand-up",
            critterId: home,
            title: "Write up today's stand-up",
            state: "queued",
            order: 0,
            updatedAtMs: 0,
            ...olderTaskDefaults,
          },
        ],
      })),
    );

    await waitFor(() =>
      expect(computer.runAgent).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ mcpServers: [bridge, signedIn] }),
      ),
    );
    // Asked of both plugins, beside the crib's own tools, which need no sign-in.
    expect(computer.signIntoPlugins).toHaveBeenCalledWith([calendar, notion]);
    // Each is used through its critter, at the piece it belongs to.
    expect(computer.relayPlugins).toHaveBeenCalledWith(
      [{ server: signedIn, piece: "letterbox" }],
      expect.objectContaining({ goTo: expect.any(Function) }),
    );
  });
});
