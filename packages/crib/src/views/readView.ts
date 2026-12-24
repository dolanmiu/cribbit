import jsonata from "jsonata";
import { z } from "zod";

import { type BlockData, blockData, type BlockKind } from "./blockData";
import { lostNames } from "./lostNames";
import type { ViewBlock, ViewSpec } from "./viewSpec";

/** What each source answered, by the name the view gave it. */
export type SourceAnswers = Readonly<Record<string, unknown>>;

/** A block that read well, with what its component draws. */
export type BlockReading = {
  [Kind in BlockKind]: { readonly kind: Kind; readonly data: BlockData<Kind> };
}[BlockKind];

/**
 * Why a block couldn't be read, in words for whoever mends it: which block,
 * and what was wrong with what its recipe gave.
 */
export type BlockProblem = { readonly block: number; readonly reason: string };

export type ViewReading =
  | { readonly state: "read"; readonly blocks: readonly BlockReading[] }
  | { readonly state: "broken"; readonly problems: readonly BlockProblem[] };

/**
 * The most a recipe may take. Recipes are written by an agent from a service's
 * own answer, so one that runs away is stopped rather than trusted.
 */
const recipeLimits = { timeout: 1000, stack: 200, sequence: 20_000 };

/** Where in a reading something was wrong, without saying which of many rows it was. */
const placeOf = (path: readonly PropertyKey[]): string => {
  return path.filter((step) => typeof step !== "number").join(" › ") || "The whole answer";
};

/**
 * What was wrong with a reading, each thing said once however many rows it's
 * wrong in, since a renamed field is one mistake and not three hundred.
 */
export const inWords = (error: unknown): string => {
  if (error instanceof z.ZodError) {
    const said = error.issues.map(({ path, message }) =>
      message.endsWith("received undefined")
        ? `${placeOf(path)} is missing`
        : `${placeOf(path)}: ${message}`,
    );

    return [...new Set(said)].slice(0, 4).join("; ");
  }

  return error instanceof Error
    ? error.message
    : String((error as { readonly message?: unknown }).message ?? error);
};

/** How many things a reading holds, beyond the words its recipe wrote itself. */
const held = ({ kind, data }: BlockReading): number => {
  switch (kind) {
    case "calendar":
      return data.events.length;
    case "board":
      return data.columns.length;
    case "table":
      return data.rows.length;
    case "chat":
      return data.messages.length;
    case "departures":
      return data.services.length;
    case "weather":
      return 1;
    case "figures":
      return data.figures.length;
    case "chart":
      return data.series.flatMap(({ points }) => points).length;
    case "list":
      return data.items.length;
  }
};

/**
 * What a recipe knows beyond its sources' answers: `$today`, the date where
 * the view is read, since JSONata's own clock only tells UTC.
 */
export type RecipeWords = { readonly today?: string };

/** What a recipe's expression gives for `answers`, within its limits. */
const workOut = (
  expression: string,
  answers: SourceAnswers,
  words: RecipeWords,
): Promise<unknown> => {
  return jsonata(expression, recipeLimits).evaluate(answers, { ...words });
};

/** How much each block of a reading holds, said for the agent that built it. */
export const describeReading = (blocks: readonly BlockReading[]): string => {
  return blocks.map((block) => `${block.kind} (${held(block)} in it)`).join(", ");
};

/**
 * What a view's glance gives for its piece's hook, as text, or an empty text
 * when it gives nothing.
 */
export const readGlance = async (
  data: string,
  answers: SourceAnswers,
  words: RecipeWords = {},
): Promise<string> => {
  const given = await workOut(data, answers, words);

  return given === undefined || given === null ? "" : String(given).trim();
};

const readBlock = async (
  block: ViewBlock,
  answers: SourceAnswers,
  words: RecipeWords,
): Promise<BlockReading> => {
  const given = await workOut(block.data, answers, words);
  // JSONata's own lists carry extra marks, which a plain copy leaves behind.
  const plain: unknown = given === undefined ? {} : JSON.parse(JSON.stringify(given));
  const reading = { kind: block.kind, data: blockData[block.kind].parse(plain) } as BlockReading;

  const lost = held(reading) === 0 ? lostNames(block.data, answers) : [];

  if (lost.length > 0) {
    throw new Error(
      `The service answered, but nothing in its answer matched this recipe: it has no ${lost.join(", ")}`,
    );
  }

  return reading;
};

/**
 * Works a view out from what its sources answered, without an AI. Either every
 * block reads or the view is broken: half a view that looks whole is worse
 * than the last good reading, which whoever shows it keeps.
 */
export const readView = async (
  spec: ViewSpec,
  answers: SourceAnswers,
  words: RecipeWords = {},
): Promise<ViewReading> => {
  const readings = await Promise.allSettled(
    spec.blocks.map((block) => readBlock(block, answers, words)),
  );

  const problems = readings.flatMap((reading, block) =>
    reading.status === "rejected" ? [{ block, reason: inWords(reading.reason) }] : [],
  );

  return problems.length > 0
    ? { state: "broken", problems }
    : {
        state: "read",
        blocks: readings.flatMap((reading) =>
          reading.status === "fulfilled" ? [reading.value] : [],
        ),
      };
};
