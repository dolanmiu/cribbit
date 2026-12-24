import { z } from "zod";

/** As much of a JSON schema as the shapes of blocks use. */
type Schema = {
  readonly type?: string;
  readonly description?: string;
  readonly enum?: readonly unknown[];
  readonly anyOf?: readonly Schema[];
  readonly items?: Schema;
  readonly maxItems?: number;
  readonly properties?: Readonly<Record<string, Schema>>;
  readonly required?: readonly string[];
};

const written = (schema: Schema, indent: string): string => {
  const { type, description, items, maxItems, properties, required = [] } = schema;

  if (schema.enum !== undefined) {
    return schema.enum.map((value) => JSON.stringify(value)).join(" | ");
  }

  if (schema.anyOf !== undefined) {
    return schema.anyOf.map((each) => written(each, indent)).join(" | ");
  }

  if (items !== undefined) {
    return `[${written(items, indent)}]${maxItems === undefined ? "" : ` (up to ${maxItems})`}`;
  }

  if (properties !== undefined) {
    const within = `${indent}  `;
    const lines = Object.entries(properties).map(
      ([name, each]) =>
        `${within}${name}${required.includes(name) ? "" : "?"}: ${written(each, within)}`,
    );

    return `{\n${lines.join("\n")}\n${indent}}`;
  }

  return description ?? type ?? "anything";
};

/**
 * A schema as an agent reads it, in a few lines rather than the pages its
 * JSON schema runs to: agents pay for every word they're given. It's written
 * from the schema itself, so the two can't drift apart.
 */
export const shapeOf = (schema: z.ZodType): string => {
  return written(z.toJSONSchema(schema, { io: "output", unrepresentable: "any" }) as Schema, "");
};
