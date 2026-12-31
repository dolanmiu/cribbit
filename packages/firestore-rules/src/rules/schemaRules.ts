import type {
  BooleanSpec,
  DocumentSchema,
  IntegerSpec,
  ListSpec,
  MapSpec,
  NumberSpec,
  OneOfSpec,
  StringSpec,
  TimestampSpec,
} from "@punktown/models";

import { allOf, anyOf, listOf } from "./conditions";

/**
 * Any field's spec, with the document type it was checked against forgotten.
 * The schema was already held to its type where it was declared; from here on
 * it is only walked.
 */
type AnySpec = (
  | StringSpec
  | NumberSpec
  | IntegerSpec
  | BooleanSpec
  | TimestampSpec
  | OneOfSpec<string>
  | MapSpec
  | ListSpec
  | { readonly kind: "shape"; readonly fields: AnySchema }
) & { readonly nullable?: true; readonly optional?: true };

type AnySchema = Readonly<Record<string, AnySpec>>;

const typeCheck = (value: string, spec: AnySpec): string => {
  switch (spec.kind) {
    case "string": {
      return allOf(`${value} is string`, `${value}.size() <= ${spec.maxLength}`);
    }
    case "number": {
      return allOf(`${value} is number`, `${value} >= ${spec.min}`, `${value} <= ${spec.max}`);
    }
    case "int": {
      return allOf(`${value} is int`, `${value} >= ${spec.min}`, `${value} <= ${spec.max}`);
    }
    case "bool": {
      return `${value} is bool`;
    }
    case "timestamp": {
      return `${value} is timestamp`;
    }
    case "oneOf": {
      return `${value} in ${listOf(spec.values)}`;
    }
    case "map": {
      return allOf(`${value} is map`, `${value}.size() <= ${spec.maxSize}`);
    }
    case "list": {
      return allOf(`${value} is list`, `${value}.size() <= ${spec.maxSize}`);
    }
    case "shape": {
      return matchesShape(value, spec.fields);
    }
  }
};

const fieldCheck = (value: string, spec: AnySpec): string => {
  const check = typeCheck(value, spec);

  return spec.nullable ? anyOf(`${value} == null`, check) : check;
};

/**
 * A field of `value` by `name`. A name that isn't a plain identifier, such as
 * a kind of plant with a hyphen in it, is looked up by key, since `a.red-x`
 * would read as a sum.
 */
const keyOf = (value: string, name: string): string => {
  return /^[A-Za-z_]\w*$/.test(name) ? `${value}.${name}` : `${value}['${name}']`;
};

const matchesShape = (value: string, schema: AnySchema): string => {
  const fields = Object.entries(schema);
  const required = fields.filter(([, { optional }]) => optional !== true).map(([name]) => name);

  return allOf(
    `${value} is map`,
    `${value}.keys().hasAll(${listOf(required)})`,
    `${value}.keys().hasOnly(${listOf(Object.keys(schema))})`,
    ...fields.map(([name, spec]) => {
      const check = fieldCheck(keyOf(value, name), spec);

      return spec.optional === true ? anyOf(`!('${name}' in ${value})`, check) : check;
    }),
  );
};

/**
 * Rules source that holds `value` to a document's schema from `@punktown/models`:
 * exactly its keys, but for any it says can be left out, each of the type and within the bounds its spec gives,
 * nested maps checked the same way. Because the schema itself is checked
 * against the document type, a write the rules accept has the shape the type
 * promises.
 */
export const matchesSchema = <Document>(
  value: string,
  schema: DocumentSchema<Document>,
): string => {
  return matchesShape(value, schema as unknown as AnySchema);
};
