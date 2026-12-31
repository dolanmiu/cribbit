import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { bareHome, emptyPlan, type HomePlan } from "@punktown/crib/ground";
import { nearPlots, townWith } from "@punktown/crib/testing/sampleTown";

import { soundsBetween } from "./soundsBetween";
import { useBuildSounds } from "./useBuildSounds";

const [first, second] = nearPlots;

const homeWith = (...town: Parameters<typeof townWith>): HomePlan => ({
  town: townWith(...town),
  drawn: emptyPlan,
});

describe("soundsBetween", () => {
  it("hears each block, path and bit of land that comes, and one for whatever goes", () => {
    const land = homeWith({}, [], [first, second]);
    const housed = homeWith({ [first]: 2 }, [], [first, second]);

    expect(soundsBetween(bareHome, land).map(({ kind }) => kind)).toEqual(["land", "land"]);
    expect(soundsBetween(land, housed)).toEqual([
      { kind: "block", storey: 0 },
      { kind: "block", storey: 1 },
    ]);
    expect(soundsBetween(housed, land)).toEqual([{ kind: "gone" }]);
    expect(soundsBetween(land, land)).toEqual([]);
  });

  it("never makes a din of a whole street coming at once", () => {
    expect(soundsBetween(bareHome, homeWith({}))).toHaveLength(5);
  });
});

/** Just enough of the browser's audio to count what's played. */
const createFakeAudio = () => {
  const started = vi.fn();
  const param = {
    value: 0,
    setValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
  };
  const node = {
    connect: (to: unknown) => to,
    frequency: param,
    gain: param,
    start: started,
    stop: vi.fn(),
    type: "",
    buffer: null,
  };

  class FakeAudio {
    readonly currentTime = 0;
    readonly sampleRate = 100;
    readonly destination = node;
    readonly resume = async () => {};
    readonly createOscillator = () => ({ ...node });
    readonly createGain = () => ({ ...node });
    readonly createBiquadFilter = () => ({ ...node });
    readonly createBufferSource = () => ({ ...node });
    readonly createBuffer = (_channels: number, length: number) => ({
      getChannelData: () => new Float32Array(length),
    });
  }

  return { FakeAudio, started };
};

describe("useBuildSounds", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  const renderSounds = (active = true) => {
    const { FakeAudio, started } = createFakeAudio();

    vi.stubGlobal("AudioContext", FakeAudio);

    const view = renderHook(({ shown }) => useBuildSounds(active, shown), {
      initialProps: { shown: homeWith({}) },
    });

    return { ...view, started, build: (home: HomePlan) => view.rerender({ shown: home }) };
  };

  it("pops as each block lands, and stays quiet once it's told to be", () => {
    const { result, started, build } = renderSounds();

    build(homeWith({ [first]: 1 }));

    expect(started).toHaveBeenCalledOnce();

    act(() => result.current.toggle());
    build(homeWith({ [first]: 2 }));

    expect(result.current.on).toBe(false);
    expect(started).toHaveBeenCalledOnce();
    // This browser stays quiet next time too.
    expect(renderSounds().result.current.on).toBe(false);
  });

  it("makes no sound outside Build, whoever's building", () => {
    const { started, build } = renderSounds(false);

    build(homeWith({ [first]: 1 }));

    expect(started).not.toHaveBeenCalled();
  });
});
