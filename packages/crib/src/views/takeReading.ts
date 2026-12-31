import { limits, viewSettings, type ViewTrouble } from "@punktown/models";

import { furnitureSpecs } from "../furniture/catalogue";
import { type HookKind, type HookSpec, hookValueProblem } from "../furniture/hooks";
import { ownTimeZone } from "../timeZone";
import {
  describeReading,
  inWords,
  readGlance,
  readView,
  type RecipeWords,
  type SourceAnswers,
} from "./readView";
import { fillArguments } from "./sourceArguments";
import { type ReadSources, SourceTrouble } from "./sourceTrouble";
import type { ViewSpec } from "./viewSpec";

/** What came of trying to read something. */
export type Taken<Read> =
  | ({ readonly kind: "read" } & Read)
  | {
      readonly kind: "trouble";
      readonly trouble: ViewTrouble;
      /** What went wrong, in words an agent can act on and a person can read. */
      readonly problem: string;
      /** What the sources did answer, for whoever is building the view to look at. */
      readonly answers?: SourceAnswers;
    };

/** A whole view read, written out as it's stored. */
export type TakenReading = Taken<{
  readonly blocks: string;
  /** What the piece's hook shows from it, if the view has it show something. */
  readonly glance: string | null;
  /** What it holds, in a few words. */
  readonly holds: string;
}>;

/** The hook called `key`, whichever piece has it: each has a name of its own. */
const hookCalled = (key: string): HookSpec | undefined => {
  return Object.values(furnitureSpecs)
    .flatMap(({ hooks }) => hooks)
    .find((hook) => hook.key === key);
};

/** What a recipe may ask of the computer reading it. */
const wordsNow = (): RecipeWords => {
  return fillArguments({ today: "{{today}}" }, { nowMs: Date.now(), timeZone: ownTimeZone() });
};

const trouble = (
  kind: ViewTrouble,
  problem: string,
  answers?: SourceAnswers,
): Extract<TakenReading, { kind: "trouble" }> => ({
  kind: "trouble",
  trouble: kind,
  problem: problem.slice(0, limits.detail),
  answers,
});

const troubleFrom = (error: unknown) => {
  return error instanceof SourceTrouble
    ? trouble(error.trouble, error.message)
    : trouble("unreachable", inWords(error));
};

/** What a hook shows when a view has nothing for it, so it never goes on showing yesterday's. */
const nothing: Readonly<Record<HookKind, string>> = {
  text: "Nothing to show",
  count: "0",
  level: "0",
};

const glanceOf = async (
  { glance }: ViewSpec,
  answers: SourceAnswers,
): Promise<{ readonly value: string | null; readonly problem: string | null }> => {
  if (glance === undefined) {
    return { value: null, problem: null };
  }

  const hook = hookCalled(glance.hook);

  if (hook === undefined) {
    return { value: null, problem: `No piece has a hook called ${glance.hook}` };
  }

  try {
    const given = await readGlance(glance.data, answers, wordsNow());
    const value = given === "" ? nothing[hook.kind] : given.slice(0, limits.hookValue);

    return { value, problem: hookValueProblem(hook.kind, value) };
  } catch (error) {
    return { value: null, problem: inWords(error) };
  }
};

/**
 * Reads a view from start to finish without an AI: asks its sources, works
 * its blocks out from what they answer, and writes them out to be stored.
 * The agent building a view and the runner keeping it both read it this way,
 * so a view that was built is one that reads.
 */
export const takeReading = async (spec: ViewSpec, read: ReadSources): Promise<TakenReading> => {
  let answers: SourceAnswers;

  try {
    answers = await read(spec);
  } catch (error) {
    return troubleFrom(error);
  }

  const reading = await readView(spec, answers, wordsNow());

  if (reading.state === "broken") {
    const said = reading.problems.map(
      ({ block, reason }) => `Block ${block + 1} (${spec.blocks[block].kind}): ${reason}.`,
    );

    return trouble("changed", said.join(" "), answers);
  }

  const blocks = JSON.stringify(reading.blocks);

  if (blocks.length > viewSettings.readingLength) {
    return trouble(
      "changed",
      `It reads ${blocks.length} characters, and a view holds ${viewSettings.readingLength}: ask for less, or keep fewer.`,
      answers,
    );
  }

  const glance = await glanceOf(spec, answers);

  return glance.problem === null
    ? { kind: "read", blocks, glance: glance.value, holds: describeReading(reading.blocks) }
    : trouble("changed", `What it shows at a glance: ${glance.problem}`, answers);
};

/** Reads the page of a view's chat before one, asked for as `older`, written out to be sent. */
export const takeOlderPage = async (
  spec: ViewSpec,
  older: string,
  read: ReadSources,
): Promise<Taken<{ readonly page: string }>> => {
  const chat = spec.blocks.find(({ kind }) => kind === "chat");

  if (chat === undefined) {
    return trouble("changed", "This view has no chat to read back through.");
  }

  try {
    const reading = await readView(
      { ...spec, blocks: [chat] },
      await read(spec, older),
      wordsNow(),
    );

    if (reading.state === "broken") {
      return trouble("changed", `${reading.problems[0].reason}.`);
    }

    const page = JSON.stringify(reading.blocks[0].data);

    return page.length > viewSettings.readingLength
      ? trouble("changed", "That page is too long to send.")
      : { kind: "read", page };
  } catch (error) {
    return troubleFrom(error);
  }
};
