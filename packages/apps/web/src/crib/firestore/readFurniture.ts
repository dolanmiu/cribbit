import type { QueryDocumentSnapshot } from "firebase/firestore";

import { type FurnitureDocument, furnitureKinds } from "@cribbit/models";

import type { PlacedFurniture } from "../../furniture/footprint";

/**
 * The pieces standing in the crib, in id order so every player lists them
 * alike. A piece of a kind this build doesn't sell yet, placed from a newer
 * one, is left out rather than drawn as something it isn't.
 */
export function furnitureOf(docs: readonly QueryDocumentSnapshot[]): PlacedFurniture[] {
  return docs
    .map((snapshot) => ({ id: snapshot.id, ...(snapshot.data() as FurnitureDocument) }))
    .filter(({ kind }) => (furnitureKinds as readonly string[]).includes(kind))
    .map(({ id, kind, at, rotation }) => ({ id, kind, at: { x: at.x, z: at.z }, rotation }))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}
