import { runnerSettings, viewSettings } from "@punktown/models";

import type { FurnishingsStore } from "../firestore/furnitureStore";
import type { TaskWrites } from "../firestore/taskWrites";
import type { ViewStore } from "../firestore/viewStore";
import { nextOrder } from "../runner/taskQueue";
import type { RunningCrib, StandingPiece } from "../runningCrib";
import type { ReadSources } from "../views/sourceTrouble";
import type { StoredView, StoredViewAsk, StoredViewReading } from "../views/storedView";
import type { ViewSpec } from "../views/viewSpec";
import { mendViewTitle, viewTaskInHand } from "../views/viewTasks";

/** Where views are kept, and what else in the crib keeping them current changes. */
export type ViewKeepingMeans = {
  readonly views: Pick<
    ViewStore,
    "watch" | "watchAsks" | "readReading" | "keep" | "fail" | "answer" | "forget"
  >;
  /** Shows what a view gives its piece at a glance. */
  readonly setHook: FurnishingsStore["setHook"];
  readonly queue: TaskWrites["queue"];
};

/** Everything keeping views current reaches outside itself, so tests can stand in for each. */
export type ViewKeepingOptions = ViewKeepingMeans & {
  readonly cribId: string;
  /** The critter whose agent built the views to keep. */
  readonly critterId: string;
  /** Whoever runs it, whose sign-ins its views are read with. */
  readonly uid: string;
  /** This runner, which reads them only while it holds the critter. */
  readonly runnerId: string;
  readonly readSources: ReadSources;
  /** Tells the person whose computer it is what couldn't be read. */
  readonly onNote: (line: string) => void;
};

export type ViewKeeping = {
  /** Looks at the crib as it now stands. */
  readonly look: (crib: RunningCrib) => void;
  readonly stop: () => void;
};

const minuteMs = 60_000;

/**
 * What works a recipe out, fetched once there's a view to read. The web app
 * and the extension carry this file without ever keeping a view in a browser,
 * and it brings in more than the rest of the runner put together.
 */
const loadReader = async () => {
  const [{ specFrom }, { takeOlderPage, takeReading }] = await Promise.all([
    import("../views/storedText"),
    import("../views/takeReading"),
  ]);

  return { specFrom, takeOlderPage, takeReading };
};

/** How old something asked of a view is when nobody can still be waiting for it. */
const staleAskMs = 10 * minuteMs;

const messageOf = (error: unknown): string => {
  return error instanceof Error ? error.message : String(error);
};

/** When a view is next to be read: sooner after a failed try, which may have been a passing one. */
const nextAtMs = ({ everyMinutes }: ViewSpec, last: StoredViewReading): number => {
  const minutes = last.trouble === null ? everyMinutes : viewSettings.retryMinutes;

  return last.triedAtMs + minutes * minuteMs;
};

/**
 * Whether a view should be handed to its critter's agent to mend: its service
 * changed, twice running so it's no hiccup, and nobody asked lately. Each ask
 * is an agent's turn, which costs its person tokens.
 */
const needsMending = (last: StoredViewReading, nowMs: number): boolean => {
  const askedAgo = nowMs - (last.mendAskedAtMs ?? -Infinity);

  return last.trouble === "changed" && askedAgo > viewSettings.mendAgainHours * 60 * minuteMs;
};

/**
 * Keeps the views a critter's agent built current, from the computer that
 * runs it, and answers what people ask of them. None of it takes an AI: each
 * view is a recipe, read again whenever it's due. Only one whose service has
 * changed is worth an agent's turn, and then a task is queued to mend it.
 */
export const startViewKeeping = (options: ViewKeepingOptions): ViewKeeping => {
  const { cribId, critterId, uid, views, readSources, onNote } = options;
  let crib: RunningCrib | null = null;
  let built: readonly StoredView[] = [];
  let asks: readonly StoredViewAsk[] = [];
  let stopped = false;
  /** How each view last read, by when it was built, since a new one starts afresh. */
  const known = new Map<string, StoredViewReading>();
  const reading = new Map<string, Promise<string | null>>();
  const answering = new Set<string>();
  const glances = new Map<string, string>();
  const said = new Set<string>();

  const noteOnce = (line: string): void => {
    if (!said.has(line)) {
      said.add(line);
      onNote(line);
    }
  };

  const keyOf = ({ furnitureId, builtAtMs }: StoredView): string => `${furnitureId} ${builtAtMs}`;
  const isStanding = (view: StoredView): boolean => {
    return !stopped && built.some((each) => keyOf(each) === keyOf(view));
  };

  const lastReading = async (view: StoredView): Promise<StoredViewReading | null> => {
    return known.get(keyOf(view)) ?? (await views.readReading(cribId, view.furnitureId));
  };

  const showGlance = async (view: StoredView, spec: ViewSpec, value: string): Promise<void> => {
    const { furnitureId } = view;

    if (spec.glance !== undefined && glances.get(furnitureId) !== value) {
      await options.setHook(cribId, uid, {
        furnitureId,
        hook: spec.glance.hook,
        value,
        wiring: `Read from its view, ${spec.title}`,
        everyMinutes: 0,
        critterId,
      });
      glances.set(furnitureId, value);
    }
  };

  const askToMend = async (piece: StandingPiece): Promise<void> => {
    if (crib !== null) {
      await options.queue(cribId, {
        id: crypto.randomUUID(),
        critterId,
        title: mendViewTitle(piece),
        order: nextOrder(crib, critterId),
        createdBy: uid,
      });
    }
  };

  /** Reads a view now, giving why it couldn't be, or `null` when it could. */
  const read = async (view: StoredView, spec: ViewSpec): Promise<string | null> => {
    const { takeReading } = await loadReader();
    const last = await lastReading(view);
    const taken = await takeReading(spec, readSources);

    // It was built again, or taken down, while its service was answering.
    if (!isStanding(view)) {
      return null;
    }

    const nowMs = Date.now();

    if (taken.kind === "read") {
      const { blocks, glance } = taken;

      await views.keep(cribId, uid, view, blocks);
      known.set(keyOf(view), {
        blocks,
        trouble: null,
        problem: null,
        readAtMs: nowMs,
        triedAtMs: nowMs,
        mendAskedAtMs: null,
      });
      await showGlance(view, spec, glance ?? "");

      return null;
    }

    const { trouble, problem } = taken;
    const piece = crib?.furniture.find(({ id }) => id === view.furnitureId);
    const mendAsked =
      trouble === "changed" &&
      last !== null &&
      needsMending(last, nowMs) &&
      piece !== undefined &&
      viewTaskInHand(crib?.tasks ?? [], view.furnitureId) === undefined;

    if (mendAsked) {
      await askToMend(piece);
    }

    if (last !== null) {
      await views.fail(cribId, uid, view, { trouble, problem, mendAsked });
      known.set(keyOf(view), {
        ...last,
        trouble,
        problem,
        triedAtMs: nowMs,
        mendAskedAtMs: mendAsked ? nowMs : last.mendAskedAtMs,
      });
    }

    noteOnce(`Couldn't read its view, ${spec.title}: ${problem}`);

    return problem;
  };

  /** Reads a view, or waits for the reading already under way. */
  const readOnce = (view: StoredView, spec: ViewSpec): Promise<string | null> => {
    const key = keyOf(view);
    const underWay = reading.get(key);

    if (underWay !== undefined) {
      return underWay;
    }

    const started = read(view, spec).finally(() => reading.delete(key));

    reading.set(key, started);

    return started;
  };

  const readIfDue = async (view: StoredView): Promise<void> => {
    const { specFrom } = await loadReader();
    const spec = specFrom(view.recipe);

    if (spec === null || reading.has(keyOf(view))) {
      return;
    }

    const last = await lastReading(view);

    if (last !== null) {
      known.set(keyOf(view), last);
    }

    if (isStanding(view) && (last === null || Date.now() >= nextAtMs(spec, last))) {
      await readOnce(view, spec);
    }
  };

  const answerTo = async (
    ask: StoredViewAsk,
  ): Promise<Pick<StoredViewAsk, "answer" | "problem">> => {
    const { specFrom, takeOlderPage } = await loadReader();
    const view = mine().find(({ furnitureId }) => furnitureId === ask.furnitureId);
    const spec = view === undefined ? null : specFrom(view.recipe);

    if (view === undefined || spec === null) {
      return { answer: null, problem: "This computer has no such view to read." };
    }

    if (ask.older === null) {
      return { answer: null, problem: await readOnce(view, spec) };
    }

    const taken = await takeOlderPage(spec, ask.older, readSources);

    return taken.kind === "read"
      ? { answer: taken.page, problem: null }
      : { answer: null, problem: taken.problem };
  };

  const seeToAsk = async (ask: StoredViewAsk): Promise<void> => {
    if (Date.now() - ask.askedAtMs > staleAskMs) {
      await views.forget(cribId, ask.id);
    } else if (!ask.over) {
      await views.answer(cribId, ask.id, await answerTo(ask));
    }
  };

  /** The views this computer built, and so can read. */
  const mine = (): readonly StoredView[] => {
    return built.filter((view) => view.critterId === critterId && view.builtBy === uid);
  };

  const check = (): void => {
    const holder = crib?.critters.find(({ id }) => id === critterId)?.runner;

    if (stopped || holder !== options.runnerId) {
      return;
    }

    for (const view of mine()) {
      readIfDue(view).catch((error: unknown) =>
        noteOnce(`Couldn't keep a view current: ${messageOf(error)}`),
      );
    }

    for (const ask of asks.filter(({ id }) => !answering.has(id))) {
      answering.add(ask.id);
      seeToAsk(ask)
        .catch((error: unknown) => noteOnce(`Couldn't answer for a view: ${messageOf(error)}`))
        .finally(() => answering.delete(ask.id));
    }
  };

  const onError = (error: Error): void => noteOnce(`Couldn't follow its views: ${error.message}`);
  const stopViews = views.watch(
    cribId,
    (now) => {
      built = now;
      check();
    },
    onError,
  );
  const stopAsks = views.watchAsks(
    cribId,
    critterId,
    (now) => {
      asks = now;
      check();
    },
    onError,
  );
  // Time passing is a change no listener hears, and what makes a view due.
  const timer = setInterval(check, runnerSettings.dutyTickSeconds * 1000);

  return {
    look: (now) => {
      crib = now;
      check();
    },
    stop: () => {
      stopped = true;
      clearInterval(timer);
      stopViews();
      stopAsks();
    },
  };
};
