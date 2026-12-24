import jsonata from "jsonata";
import { z } from "zod";

import { type BlockData, blockData, type BlockKind } from "./blockData";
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
const inWords = (error: unknown): string => {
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
 * Whether a reading that fits is still an empty one, though its source sent
 * something. A renamed field reads as nothing at all rather than as an error,
 * which would leave a calendar looking free on a busy day.
 */
const lostEverything = (recipe: string, reading: BlockReading, answers: SourceAnswers): boolean => {
  const used = Object.entries(answers).filter(([name]) => new RegExp(`\\b${name}\\b`).test(recipe));

  return held(reading) === 0 && used.some(([, answer]) => holdsThings(answer));
};

const holdsThings = (answer: unknown): boolean => {
  if (Array.isArray(answer)) {
    return answer.length > 0;
  }

  return typeof answer === "object" && answer !== null && Object.values(answer).some(holdsThings);
};

const readBlock = async (block: ViewBlock, answers: SourceAnswers): Promise<BlockReading> => {
  const given: unknown = await jsonata(block.data, recipeLimits).evaluate(answers);
  // JSONata's own lists carry extra marks, which a plain copy leaves behind.
  const plain: unknown = given === undefined ? {} : JSON.parse(JSON.stringify(given));
  const reading = { kind: block.kind, data: blockData[block.kind].parse(plain) } as BlockReading;

  if (lostEverything(block.data, reading, answers)) {
    throw new Error("The service answered, but nothing in its answer matched this recipe");
  }

  return reading;
};

/**
 * Works a view out from what its sources answered, without an AI. Either every
 * block reads or the view is broken: half a view that looks whole is worse
 * than the last good reading, which whoever shows it keeps.
 */
export const readView = async (spec: ViewSpec, answers: SourceAnswers): Promise<ViewReading> => {
  const readings = await Promise.allSettled(spec.blocks.map((block) => readBlock(block, answers)));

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
