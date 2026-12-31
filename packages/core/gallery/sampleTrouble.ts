import type { SourceAnswers, ViewDraft } from "@punktown/crib/views";

import type { SampleName } from "./useSampleView";

/** A field a service might rename overnight, and how a recipe follows it. */
type Rename = {
  readonly field: string;
  readonly to: string;
  /** What the recipe calls it by, when the bare name would match too much. */
  readonly inRecipe?: readonly [from: RegExp, to: string];
};

const renames: Readonly<Record<SampleName, Rename>> = {
  calendar: { field: "summary", to: "subject" },
  board: { field: "name", to: "label" },
  sales: { field: "creationDate", to: "createdAt" },
  inventory: { field: "rows", to: "records", inRecipe: [/query\.rows/g, "query.records"] },
  chat: { field: "text", to: "body", inRecipe: [/": text/g, '": body'] },
  trains: { field: "std", to: "scheduled" },
  weather: { field: "temperature_2m", to: "temp_c" },
};

/** The same answer after the service has renamed a field, as services do without saying. */
export const changedAnswers = (name: SampleName, answers: SourceAnswers): SourceAnswers => {
  const { field, to } = renames[name];

  return JSON.parse(JSON.stringify(answers).replaceAll(`"${field}":`, `"${to}":`)) as SourceAnswers;
};

/**
 * The recipe an agent would leave after looking at the new answer. No agent
 * runs in the gallery, so this stands in for its work.
 */
export const mendedSpec = (name: SampleName, spec: ViewDraft): ViewDraft => {
  const { field, to, inRecipe } = renames[name];
  const [from, into] = inRecipe ?? [new RegExp(`\\b${field}\\b`, "g"), to];

  return {
    ...spec,
    blocks: spec.blocks.map((block) => ({ ...block, data: block.data.replace(from, into) })),
  };
};

/** Another go at the same view, where building it again would sensibly differ. */
export const rebuiltSpec = (spec: ViewDraft): ViewDraft => ({
  ...spec,
  blocks: spec.blocks.map((block) => {
    if (block.kind === "calendar") {
      return { ...block, opens: block.opens === "month" ? "week" : "month" };
    }

    return block.form === "columns" || block.form === "line"
      ? { ...block, form: block.form === "line" ? "columns" : "line" }
      : block;
  }),
});
