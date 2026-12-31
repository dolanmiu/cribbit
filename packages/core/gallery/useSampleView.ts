import { useCallback, useEffect, useMemo, useState } from "react";

import { sampleViews } from "@punktown/crib/testing/sampleViews";
import {
  type BlockReading,
  readView,
  type SourceAnswers,
  type ViewDraft,
  type ViewSpec,
  viewSpec,
} from "@punktown/crib/views";

import type { ViewState } from "../src/ui/views/ViewFrame/ViewFrame";
import { changedAnswers, mendedSpec, rebuiltSpec } from "./sampleTrouble";

export type SampleName = keyof typeof sampleViews;

type Held = {
  readonly draft: ViewDraft;
  readonly answers: SourceAnswers;
  readonly readings: readonly BlockReading[];
  readonly readAt: Date;
  readonly hasChanged: boolean;
  readonly state: ViewState;
};

const wait = (milliseconds: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, milliseconds);
  });

const firstHeld = (name: SampleName): Held => ({
  draft: sampleViews[name].spec,
  answers: sampleViews[name].answers(new Date()),
  readings: [],
  readAt: new Date(),
  hasChanged: false,
  state: { is: "reading" },
});

/** Reads a view for real, keeping the last good reading if it breaks. */
const readAgain = async (held: Held, answers: SourceAnswers): Promise<Held> => {
  const reading = await readView(viewSpec.parse(held.draft), answers);

  return reading.state === "read"
    ? { ...held, answers, readings: reading.blocks, readAt: new Date(), state: { is: "ready" } }
    : {
        ...held,
        answers,
        state: { is: "broken", reason: reading.problems[0].reason, since: new Date() },
      };
};

export type SampleView = Omit<Held, "draft"> & {
  readonly spec: ViewSpec;
  readonly refresh: () => void;
  readonly rebuild: () => void;
  readonly change: () => void;
  readonly fix: () => void;
};

/**
 * One of the sample views, live: its recipe is really worked out over its
 * made-up service's answer each time. Only the agent is acted, by a pause and
 * a recipe written beforehand.
 */
export const useSampleView = (name: SampleName): SampleView => {
  const [held, setHeld] = useState(() => firstHeld(name));

  const answersNow = useCallback(
    (hasChanged: boolean): SourceAnswers => {
      const answers = sampleViews[name].answers(new Date());

      return hasChanged ? changedAnswers(name, answers) : answers;
    },
    [name],
  );

  useEffect(() => {
    let isCurrent = true;
    const first = firstHeld(name);

    void readAgain(first, first.answers).then((next) => {
      if (isCurrent) {
        setHeld(next);
      }
    });

    return () => {
      isCurrent = false;
    };
  }, [name]);

  const work = async (state: ViewState, pause: number, next: Held) => {
    setHeld({ ...held, state });
    await wait(pause);
    setHeld(await readAgain(next, answersNow(next.hasChanged)));
  };
  const spec = useMemo(() => viewSpec.parse(held.draft), [held.draft]);
  const building = (words: string): ViewState => ({ is: "building", words });

  return {
    ...held,
    spec,
    refresh: () => void work({ is: "reading" }, 600, held),
    rebuild: () =>
      void work(building("Pip is building this view again"), 1800, {
        ...held,
        draft: rebuiltSpec(held.draft),
      }),
    change: () => void work({ is: "reading" }, 600, { ...held, hasChanged: true }),
    fix: () =>
      void work(building("Pip is matching the recipe to the new answer"), 1800, {
        ...held,
        draft: mendedSpec(name, held.draft),
      }),
  };
};
