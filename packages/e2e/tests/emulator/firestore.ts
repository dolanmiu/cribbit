/**
 * Reading Firestore as the emulator's admin, which the security rules never
 * apply to, so a test can check what the app wrote without being in the crib.
 *
 * Paths are given relative to the database root (`cribs/abc/members/xyz`),
 * the shape `@punktown/models`' path helpers produce.
 */
import type { APIRequestContext } from "@playwright/test";

import { emulatorAdminToken, firestoreBase } from "./constants";

/** One value in the REST API's wire format, which wraps each in its type. */
type FirestoreValue =
  | { readonly nullValue: null }
  | { readonly booleanValue: boolean }
  | { readonly integerValue: string }
  | { readonly doubleValue: number }
  | { readonly stringValue: string }
  | { readonly timestampValue: string }
  | { readonly referenceValue: string }
  | { readonly arrayValue: { readonly values?: readonly FirestoreValue[] } }
  | { readonly mapValue: { readonly fields?: Readonly<Record<string, FirestoreValue>> } };

type FirestoreFields = Readonly<Record<string, FirestoreValue>>;

/**
 * Unwraps a value back into a plain one. Integers come back as numbers and
 * timestamps as `Date`s, so a test compares what it reads with what it wrote.
 */
const fromFirestoreValue = (value: FirestoreValue): unknown => {
  if ("nullValue" in value) return null;
  if ("booleanValue" in value) return value.booleanValue;
  if ("integerValue" in value) return Number(value.integerValue);
  if ("doubleValue" in value) return value.doubleValue;
  if ("stringValue" in value) return value.stringValue;
  if ("timestampValue" in value) return new Date(value.timestampValue);
  if ("referenceValue" in value) return value.referenceValue;
  if ("arrayValue" in value) return (value.arrayValue.values ?? []).map(fromFirestoreValue);

  return fromFirestoreFields(value.mapValue.fields);
};

const fromFirestoreFields = (fields: FirestoreFields = {}): Record<string, unknown> => {
  return Object.fromEntries(
    Object.entries(fields).map(([key, value]) => [key, fromFirestoreValue(value)]),
  );
};

/**
 * A document's data as the admin reads it, or `undefined` while there is none,
 * so `expect.poll` can wait for one the app is still writing.
 */
export const readDocument = async <T = Record<string, unknown>>(
  request: APIRequestContext,
  path: string,
): Promise<T | undefined> => {
  const response = await request.get(`${firestoreBase}/${path}`, {
    headers: { Authorization: `Bearer ${emulatorAdminToken}` },
  });

  if (response.status() === 404) {
    return undefined;
  }

  if (!response.ok()) {
    throw new Error(`Reading ${path} failed: ${response.status()} ${await response.text()}`);
  }

  const { fields } = (await response.json()) as { fields?: FirestoreFields };

  return fromFirestoreFields(fields) as T;
};
