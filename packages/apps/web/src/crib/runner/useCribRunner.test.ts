import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { runnerSettings } from "@punktown/models";

import { pip } from "../../account/fakeAccounts.test-utils";
import type { CribSnapshot } from "../cribSnapshot";
import { createFakeCribs } from "../fakeCribs.test-utils";
import { sampleCrib, sampleRunner } from "../sampleCrib.test-utils";
import { useCribRunner } from "./useCribRunner";

const dutyTickMs = runnerSettings.dutyTickSeconds * 1000;

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

const renderRunner = (crib: CribSnapshot = sampleCrib()) => {
  const { cribs } = createFakeCribs(crib);
  const view = renderHook(({ current }) => useCribRunner(cribs, current, pip), {
    initialProps: { current: crib },
  });
  const runnerId = () => cribs.perform.mock.calls[0]?.[1].id;

  return { ...view, cribs, runnerId };
};

describe("useCribRunner", () => {
  it("joins a local crib as soon as it opens, as the signed-in person's browser", () => {
    const { cribs } = renderRunner();

    expect(cribs.perform).toHaveBeenCalledWith(
      "crib-1",
      expect.objectContaining({ uid: pip.uid, displayName: pip.displayName, kind: "browser" }),
      { type: "join" },
    );
  });

  it("acts on each change to the crib, and on a steady tick between them", async () => {
    const { cribs, rerender, runnerId } = renderRunner();
    const crib = sampleCrib();
    const me = sampleRunner({ id: runnerId() });

    rerender({ current: { ...crib, runners: [me] } });

    expect(cribs.perform).toHaveBeenCalledWith("crib-1", expect.anything(), {
      type: "claim",
      critterId: "pip",
    });

    cribs.perform.mockClear();
    await act(async () => vi.advanceTimersByTimeAsync(dutyTickMs));

    expect(cribs.perform).toHaveBeenCalledWith("crib-1", expect.anything(), {
      type: "claim",
      critterId: "pip",
    });
  });

  it("never carries out the same duty twice at once, and tries a refused one again", async () => {
    const { cribs } = createFakeCribs();
    let refuse: (error: Error) => void = () => {};
    cribs.perform.mockReturnValueOnce(
      new Promise((_resolve, reject) => {
        refuse = reject;
      }),
    );
    renderHook(() => useCribRunner(cribs, sampleCrib(), pip));

    await act(async () => vi.advanceTimersByTimeAsync(dutyTickMs));

    expect(cribs.perform).toHaveBeenCalledTimes(1);

    await act(async () => refuse(new Error("permission-denied")));
    await act(async () => vi.advanceTimersByTimeAsync(dutyTickMs));

    expect(cribs.perform).toHaveBeenCalledTimes(2);
  });

  it("stops running the crib when it closes, even if saying so fails", async () => {
    const { cribs, unmount, runnerId } = renderRunner();
    cribs.stopRunner.mockRejectedValueOnce(new Error("unavailable"));

    unmount();
    await act(async () => vi.advanceTimersByTimeAsync(dutyTickMs));

    expect(cribs.stopRunner).toHaveBeenCalledWith("crib-1", runnerId());
    expect(cribs.perform).toHaveBeenCalledTimes(1);
  });

  it("only watches a hosted crib, which PunkTown's servers run", () => {
    const { cribs, unmount } = renderRunner({ ...sampleCrib(), hosting: "hosted" });

    unmount();

    expect(cribs.perform).not.toHaveBeenCalled();
    expect(cribs.stopRunner).not.toHaveBeenCalled();
  });
});
