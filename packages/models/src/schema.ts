/**
 * A moment as either Firebase SDK hands it back. Written by shape rather than
 * imported, so models stays free of both: the web client and the Admin SDK each
 * have their own Timestamp class, and both satisfy this.
 */
export type Timestamp = {
  readonly seconds: number;
  readonly nanoseconds: number;
  toMillis(): number;
};

/** Free text, always bounded so no field can grow a document towards its size limit. */
export type StringSpec = { readonly kind: "string"; readonly maxLength: number };

/** A whole or fractional number within a range. */
export type NumberSpec = { readonly kind: "number"; readonly min: number; readonly max: number };

/** A whole number within a range, for counters and minutes, which must never be fractional. */
export type IntegerSpec = { readonly kind: "int"; readonly min: number; readonly max: number };

export type BooleanSpec = { readonly kind: "bool" };

export type TimestampSpec = { readonly kind: "timestamp" };

/** One of a fixed set of words, such as a status or a species. */
export type OneOfSpec<Value extends string> = {
  readonly kind: "oneOf";
  readonly values: readonly Value[];
};

/**
 * Entries keyed by id, such as a plan's walls. The rules can bound how many
 * there are but cannot look inside each one, because they have no loops.
 */
export type MapSpec = { readonly kind: "map"; readonly maxSize: number };

/** An ordered list. As with a map, the rules can bound its length but not check every item. */
export type ListSpec = { readonly kind: "list"; readonly maxSize: number };

/** A map with fixed keys, checked field by field like a document of its own. */
export type ShapeSpec<Value> = { readonly kind: "shape"; readonly fields: DocumentSchema<Value> };

/**
 * A spec for a field that can be left out altogether, for one added once there
 * were already documents without it.
 */
export type Optional<Spec> = Spec & { readonly optional: true };

/** A spec that also accepts `null`, the way stored documents say "none" without a missing key. */
export type Nullable<Spec> = Spec & { readonly nullable: true };

type SpecForValue<Value> = [Value] extends [boolean]
  ? BooleanSpec
  : [Value] extends [Timestamp]
    ? TimestampSpec
    : [Value] extends [string]
      ? string extends Value
        ? StringSpec
        : OneOfSpec<Value>
      : [Value] extends [number]
        ? NumberSpec | IntegerSpec
        : [Value] extends [readonly unknown[]]
          ? ListSpec
          : [Value] extends [object]
            ? string extends keyof Value
              ? MapSpec
              : ShapeSpec<Value>
            : never;

/** How one field is stored, chosen by its TypeScript type so the two cannot disagree. */
export type FieldSpec<Value> = null extends Value
  ? Nullable<SpecForValue<Exclude<Value, null>>>
  : SpecForValue<Value>;

/**
 * A document's stored shape as data, one spec per field.
 *
 * Firestore has no schema of its own, so the document types are the schema, and
 * nothing would hold the data to them. This mirrors each type field for field:
 * every key is required unless the type itself lets it be left out, each spec's
 * kind follows from the field's type, and a field added to a type fails to
 * compile until it is described here. The rules
 * generate their shape checks from it, which is how a write that strays from
 * the type gets refused rather than stored.
 */
export type DocumentSchema<Document> = {
  readonly [Key in keyof Document]-?: object extends Pick<Document, Key>
    ? Optional<FieldSpec<Exclude<Document[Key], undefined>>>
    : FieldSpec<Document[Key]>;
};
