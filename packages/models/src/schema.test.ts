import { describe, expect, it } from "vitest";

import { critterSchema, needKinds } from "./critter";
import type { DocumentSchema, Timestamp } from "./schema";

type Sample = {
  readonly title: string;
  readonly mood: "calm" | "busy";
  readonly count: number;
  readonly done: boolean;
  readonly at: Timestamp;
  readonly note: string | null;
  readonly items: readonly string[];
  readonly byId: Readonly<Record<string, number>>;
  readonly spot: { readonly x: number };
};

describe("DocumentSchema", () => {
  it("describes every field by a spec that suits its type", () => {
    const schema: DocumentSchema<Sample> = {
      title: { kind: "string", maxLength: 10 },
      mood: { kind: "oneOf", values: ["calm", "busy"] },
      count: { kind: "int", min: 0, max: 5 },
      done: { kind: "bool" },
      at: { kind: "timestamp" },
      note: { kind: "string", maxLength: 10, nullable: true },
      items: { kind: "list", maxSize: 3 },
      byId: { kind: "map", maxSize: 3 },
      spot: { kind: "shape", fields: { x: { kind: "number", min: 0, max: 1 } } },
    };

    expect(Object.keys(schema)).toHaveLength(9);
  });

  it("refuses a schema that leaves a field out, mistypes one or forgets null", () => {
    // @ts-expect-error `title` has no spec, so a field added to a type cannot go without one.
    const missing: DocumentSchema<Pick<Sample, "title" | "done">> = { done: { kind: "bool" } };
    const mistyped: DocumentSchema<Pick<Sample, "count">> = {
      // @ts-expect-error A number cannot be described as text.
      count: { kind: "string", maxLength: 1 },
    };
    const notNullable: DocumentSchema<Pick<Sample, "note">> = {
      // @ts-expect-error A field that may be null has to say so, or the rules would refuse null.
      note: { kind: "string", maxLength: 1 },
    };
    const wrongWord: DocumentSchema<Pick<Sample, "mood">> = {
      // @ts-expect-error Only the type's own words can be listed.
      mood: { kind: "oneOf", values: ["calm", "sleepy"] },
    };

    expect([missing, mistyped, notNullable, wrongWord]).toHaveLength(4);
  });

  it("holds a critter's need levels to every kind of need", () => {
    const { needs } = critterSchema;

    expect(needs.kind === "shape" && Object.keys(needs.fields.levels.fields)).toEqual([
      ...needKinds,
    ]);
  });
});
