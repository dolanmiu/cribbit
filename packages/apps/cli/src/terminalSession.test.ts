// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AgentOutcome, AgentTask } from "@cribbit/crib/agents";
import { createPluginStore } from "@cribbit/crib/firestore";
import { db, firestore, resetFirestore } from "@cribbit/crib/testing/fakeFirestore";

import type { TerminalServices, TerminalStep } from "./terminalSession";
import {
  account,
  checkout,
  fakeServices,
  joinSampleCrib,
  settle,
  signInUrl,
  start,
  stopStarted,
} from "./terminalSession.test-utils";

vi.mock(
  "firebase/firestore",
  async () => (await import("@cribbit/crib/testing/fakeFirestore")).firestore.module,
);

// The fake server stamps every write at one moment, so the runner counts as
// beating only just after it.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(firestore.stampedAt + 1_000);
});

afterEach(async () => {
  await stopStarted();
  resetFirestore();
  vi.useRealTimers();
});

describe("startTerminal", () => {
  it("signs in through the browser when no session was kept", async () => {
    const { services, accounts } = fakeServices(null);
    const { steps } = start(services);

    await settle();

    expect(steps.slice(0, 2)).toEqual([
      { kind: "starting" },
      { kind: "signingIn", url: signInUrl },
    ]);
    expect(services.openInBrowser).toHaveBeenCalledWith(signInUrl);
    expect(accounts.signInWithGoogle).toHaveBeenCalledWith("google-id-token");
  });

  it("sends someone with no crib yet to the web app to make one", async () => {
    const { services } = fakeServices();
    const { last } = start(services);

    await settle();

    expect(services.startSignIn).not.toHaveBeenCalled();
    expect(last()).toEqual({ kind: "noCrib", webUrl: "https://cribbit.example" });
  });

  it("moves the checkout's critter in and runs it, leaving the others to the browsers", async () => {
    joinSampleCrib();
    const { last } = start(fakeServices().services);

    await settle();
    const { runnerId } = last() as Extract<TerminalStep, { kind: "running" }>;

    expect(firestore.docs.get("cribs/crib-1/critters/burrow-home")).toMatchObject({
      name: "burrow",
      species: "rabbit",
      home: "burrow-home",
      status: "complete",
    });
    expect(firestore.docs.get(`cribs/crib-1/runners/${runnerId}`)).toMatchObject({
      kind: "cli",
      home: "burrow-home",
      uid: "sam-uid",
    });
    expect(firestore.docs.get("cribs/crib-1/leases/burrow-home")).toMatchObject({
      runner: runnerId,
    });
    expect(firestore.docs.has("cribs/crib-1/leases/pip")).toBe(false);
  });

  it("asks which crib to run for someone in several, naming whose each is", async () => {
    joinSampleCrib("crib-1", 1_000);
    joinSampleCrib("crib-2", 2_000);
    firestore.docs.set("cribs/crib-2", {
      ...firestore.docs.get("cribs/crib-2"),
      name: "Thistle Hollow",
    });
    const { last } = start(fakeServices().services);

    await settle();

    expect(last()).toMatchObject({
      kind: "whichCrib",
      choice: {
        kind: "unsure",
        named: null,
        cribs: [
          { cribId: "crib-1", name: "Mossbell Meadow" },
          { cribId: "crib-2", name: "Thistle Hollow" },
        ],
      },
    });
    expect(firestore.docs.has("cribs/crib-1/critters/burrow-home")).toBe(false);
    expect(firestore.docs.has("cribs/crib-2/critters/burrow-home")).toBe(false);
  });

  it("runs the crib --crib names, or the one the checkout's critter lives in", async () => {
    joinSampleCrib("crib-1", 1_000);
    joinSampleCrib("crib-2", 2_000);
    firestore.docs.set("cribs/crib-2", {
      ...firestore.docs.get("cribs/crib-2"),
      name: "Thistle Hollow",
    });
    const named = start(fakeServices(account, { crib: "thistle hollow" }).services);

    await settle();
    await named.stop();

    expect(named.last()).toMatchObject({ kind: "running", crib: { cribId: "crib-2" } });
    expect(firestore.docs.has("cribs/crib-2/critters/burrow-home")).toBe(true);

    const again = start(fakeServices().services);

    await settle();

    expect(again.last()).toMatchObject({ kind: "running", crib: { cribId: "crib-2" } });
  });

  it("says when --crib names none of their cribs", async () => {
    joinSampleCrib();
    const { last } = start(fakeServices(account, { crib: "Elsewhere" }).services);

    await settle();

    expect(last()).toMatchObject({
      kind: "whichCrib",
      choice: { kind: "unknown", named: "Elsewhere", cribs: [{ cribId: "crib-1" }] },
    });
  });

  it("never moves a critter in twice, keeping a name someone gave it", async () => {
    joinSampleCrib();
    firestore.docs.set("cribs/crib-1/critters/burrow-home", {
      ...firestore.docs.get("cribs/crib-1/critters/pip"),
      name: "Bun",
      home: "burrow-home",
    });
    start(fakeServices().services);

    await settle();

    expect(firestore.docs.get("cribs/crib-1/critters/burrow-home")).toMatchObject({ name: "Bun" });
  });

  it("leaves the crib on stopping, handing the critter back at once", async () => {
    joinSampleCrib();
    const { stop, last } = start(fakeServices().services);

    await settle();
    const { runnerId } = last() as Extract<TerminalStep, { kind: "running" }>;
    await stop();

    expect(firestore.docs.has(`cribs/crib-1/runners/${runnerId}`)).toBe(false);
  });

  it("queues the task it was given for the checkout's critter, to wait for an agent", async () => {
    joinSampleCrib();
    const { last } = start(fakeServices(account, { queue: "Fix the flaky test" }).services);

    await settle();
    const tasks = [...firestore.docs.entries()].filter(([path]) =>
      path.startsWith("cribs/crib-1/tasks/"),
    );

    expect(tasks.map(([, task]) => task)).toContainEqual(
      expect.objectContaining({
        critterId: "burrow-home",
        title: "Fix the flaky test",
        state: "queued",
        createdBy: "sam-uid",
      }),
    );
    expect((last() as Extract<TerminalStep, { kind: "running" }>).crew[0].work.agent.kind).toBe(
      "none",
    );
  });

  it("runs the critter's tasks with its agent, in the checkout, with the crib's plugins", async () => {
    joinSampleCrib();
    await createPluginStore(db).add("crib-1", account.uid, {
      id: "p1",
      name: "Linear",
      url: "https://mcp.linear.app/mcp",
    });
    const cribTools = { name: "cribbit", command: "node", args: [], env: [] };
    const tools = { servers: [cribTools], stop: vi.fn(async () => {}) };
    const host = vi.fn<TerminalServices["hostCribTools"]>(async () => tools);
    const critter = `cribs/crib-1/critters/${checkout.home}`;
    let workedAt: unknown = null;
    const runAgent = vi.fn(
      async (_launch: readonly string[], task: AgentTask): Promise<AgentOutcome> => {
        task.report("Run npm test");
        // The agent works at the kanban board through the crib's tools.
        host.mock.calls[0][1]("kanban-1");
        await settle();
        workedAt = firestore.docs.get(critter)?.workingAt;
        return { ok: true, summary: "Fixed the race." };
      },
    );
    const { last, stop } = start(
      fakeServices(account, {
        queue: "Fix the flaky test",
        agent: { kind: "chosen", label: "Claude", launch: ["claude-acp"] },
        runAgent,
        hostCribTools: host,
      }).services,
    );

    await vi.waitFor(() => expect(runAgent).toHaveResolved());
    await settle();
    const [taskPath] = [...firestore.docs.keys()].filter(
      (path) =>
        path.startsWith("cribs/crib-1/tasks/") &&
        firestore.docs.get(path)?.critterId === "burrow-home",
    );

    expect(runAgent).toHaveBeenCalledWith(
      ["claude-acp"],
      expect.objectContaining({
        prompt: expect.stringMatching(/^Fix the flaky test\n\n/),
        cwd: "/work/burrow",
        mcpServers: [
          cribTools,
          { type: "http", name: "Linear", url: "https://mcp.linear.app/mcp", headers: [] },
        ],
      }),
    );
    expect(firestore.docs.get(taskPath)).toMatchObject({ state: "done" });
    expect(workedAt).toBe("kanban-1");
    expect(firestore.docs.get(critter)).toMatchObject({ status: "complete", workingAt: null });
    expect((last() as Extract<TerminalStep, { kind: "running" }>).crew[0].work.activity).toContain(
      "Done: Fixed the race.",
    );
    expect(host).toHaveBeenCalledWith(
      expect.objectContaining({ critterId: checkout.home }),
      expect.any(Function),
    );

    await stop();
    expect(tools.stop).toHaveBeenCalled();
  });

  it("hands the agent the plugins it's signed in to, and says which need signing in", async () => {
    joinSampleCrib();
    await createPluginStore(db).add("crib-1", account.uid, {
      id: "p1",
      name: "Notion",
      url: "https://mcp.notion.com/mcp",
    });
    const runAgent = vi.fn(async (): Promise<AgentOutcome> => ({
      ok: true,
      summary: "Copied the board.",
    }));
    const { last } = start({
      ...fakeServices(account, {
        queue: "Copy the roadmap",
        agent: { kind: "chosen", label: "Claude", launch: ["claude-acp"] },
        runAgent,
      }).services,
      signIntoPlugins: async (servers) => ({ servers: [], needSignIn: [...servers] }),
    });

    await settle();

    expect(runAgent).toHaveBeenCalledWith(
      ["claude-acp"],
      expect.objectContaining({ mcpServers: [] }),
    );
    expect((last() as Extract<TerminalStep, { kind: "running" }>).crew[0].work.activity).toContain(
      'Notion needs you to sign in before agents can use it: run cribbit plugins sign-in "Notion".',
    );
  });

  it("asks the critter's agent to look a hook it wired up again, unless told not to", async () => {
    const hour = 60 * 60_000;

    joinSampleCrib();
    firestore.docs.set("cribs/crib-1/furniture/cal-1", {
      kind: "calendar",
      at: { x: 1, z: 4 },
      rotation: 0,
      placedBy: "sam-uid",
      placedAt: { seconds: 1 },
    });
    firestore.docs.set("cribs/crib-1/hooks/cal-1_today", {
      furnitureId: "cal-1",
      hook: "today",
      value: "Stand-up at 10",
      wiring: "Google Calendar: today's events",
      everyMinutes: 60,
      critterId: "burrow-home",
      setBy: "sam-uid",
      setAt: { toMillis: () => -2 * hour },
    });
    const titles = () =>
      [...firestore.docs.entries()]
        .filter(
          ([path, task]) =>
            path.startsWith("cribs/crib-1/tasks/") && task.critterId === "burrow-home",
        )
        .map(([, task]) => task.title);

    const quiet = start(fakeServices().services);
    await settle();
    await quiet.stop();

    expect(titles()).toEqual([]);

    start(fakeServices(account, { refresh: true }).services);
    await settle();

    expect(titles()).toEqual([
      `Look up the Calendar's "What's on today" again (piece cal-1), as it was wired up`,
    ]);
  });

  it("says what went wrong", async () => {
    const { services } = fakeServices();
    vi.mocked(services.accounts.restore).mockRejectedValueOnce(new Error("offline"));
    const { last } = start(services);

    await settle();

    expect(last()).toEqual({ kind: "failed", message: "offline" });
  });
});
