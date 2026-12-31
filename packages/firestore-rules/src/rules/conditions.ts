import { base, type func, type Type, type } from "@firestore-rules/core";

/** What every `allow` and every predicate feeding one evaluates to. */
export type Condition = Type["Boolean"];

/**
 * A condition written as rules source.
 *
 * The generator's typed operators cover too little of the language for these
 * rules: there is no `is` for most types, no way to compare timestamps and no
 * map diff on a resource. Writing those parts as text and wrapping them here
 * keeps every rule body a `Condition` the generator can render.
 */
export const rule = (source: string): Condition => {
  return new type.Boolean(new base.FirestoreRulesVariable(source));
};

/** Renders a generator expression back to rules source, to embed it in a larger one. */
export const source = (expression: base.IFirestoreRulesElement): string => {
  return expression.render();
};

export const allOf = (...conditions: readonly string[]): string => {
  return `(${conditions.join(" && ")})`;
};

export const anyOf = (...conditions: readonly string[]): string => {
  return `(${conditions.join(" || ")})`;
};

/** The document as the write would leave it. */
export const incoming = "request.resource.data";

/** The document as it stands before the write. */
export const stored = "resource.data";

export const signedInUid = "request.auth.uid";

/**
 * A field of a stored document, named through its type so a field renamed in
 * `@punktown/models` breaks the rules' build instead of matching nothing.
 */
export const field = <Document>(data: string, name: keyof Document & string): string => {
  return `${data}.${name}`;
};

/**
 * A field of a stored document, or `fallback` (rules source) where documents
 * written before the field existed lack it. Like `field`, the name goes
 * through the document's type.
 */
export const fieldOr = <Document>(
  data: string,
  name: keyof Document & string,
  fallback: string,
): string => {
  return `${data}.get('${name}', ${fallback})`;
};

/**
 * The write stamps `name` with the server's clock. A client that sends
 * `serverTimestamp()` passes; one that sends its own clock's time cannot,
 * because only the server's value equals the request's time exactly.
 */
export const stampedNow = <Document>(name: keyof Document & string): string => {
  return `${field<Document>(incoming, name)} == request.time`;
};

/** The write leaves `name` as it was. */
export const unchanged = <Document>(name: keyof Document & string): string => {
  return `${field<Document>(incoming, name)} == ${field<Document>(stored, name)}`;
};

/** The write changes nothing but `names`. */
export const changesOnly = <Document>(...names: readonly (keyof Document & string)[]): string => {
  return `${incoming}.diff(${stored}).affectedKeys().hasOnly(${listOf(names)})`;
};

/** A list literal of words, for `in`, `hasOnly` and `hasAll`. */
export const listOf = (words: readonly string[]): string => {
  return `[${words.map((word) => `'${word}'`).join(", ")}]`;
};

/** The path of a document, from segments that are literal names or `$(...)` interpolations. */
export const documentPath = (...segments: readonly string[]): Type["Path"] => {
  return new type.Path(`/databases/$(database)/documents/${segments.join("/")}`);
};

/** A rules `function` that answers yes or no. */
export type BooleanFunction = func.FirestoreRulesDefineFunctionStatement<Condition>;

/**
 * A rules `function` that works out a number, such as a price. A list the
 * rules look something up in belongs in one of these: whatever is written
 * out where it's used counts again, each time, towards the size rules may be.
 */
export type NumberFunction = func.FirestoreRulesDefineFunctionStatement<Type["Integer"]>;

/** A number written as rules source, for the body of a `NumberFunction`. */
export const amount = (source: string): Type["Integer"] => {
  return new type.Integer(new base.FirestoreRulesVariable(source));
};

/** Rules source calling `fn`, with arguments given as source or as generator expressions. */
export const call = (
  fn: BooleanFunction | NumberFunction,
  ...args: readonly (string | base.IFirestoreRulesElement)[]
): string => {
  return source(
    fn.call(
      args.map((arg) => (typeof arg === "string" ? new base.FirestoreRulesVariable(arg) : arg)),
    ),
  );
};
