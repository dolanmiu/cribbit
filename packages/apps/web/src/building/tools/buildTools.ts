import type { Shape } from "@punktown/models";

/** The tools in the build palette. */
export type BuildTool = "build" | "path" | "paint" | "remove";

export const buildTools: Readonly<
  Record<BuildTool, { readonly label: string; readonly hint: string }>
> = {
  build: {
    label: "Build",
    hint: "Click the sea to raise land, then click the land to build on it",
  },
  path: { label: "Path", hint: "Drag to lay a path, or a pier out over the sea" },
  paint: { label: "Paint", hint: "Click a building to repaint it, or drag across several" },
  remove: { label: "Remove", hint: "Click a building, a path or some land to take it away" },
};

export const buildToolOrder: readonly BuildTool[] = ["build", "path", "paint", "remove"];

/** What each shape is called: by the palette, and in a sentence. */
export const shapeNames: Readonly<
  Record<Shape, { readonly label: string; readonly noun: string }>
> = {
  house: { label: "House", noun: "a house" },
  tower: { label: "Tower", noun: "a tower" },
  castle: { label: "Castle", noun: "castle walls" },
  keep: { label: "Keep", noun: "a keep" },
};
