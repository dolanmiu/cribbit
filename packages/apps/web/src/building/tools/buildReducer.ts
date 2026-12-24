import { actOnHome } from "../homeAction";
import { type BuildEvent, type BuildState, idle } from "./buildState";
import { beginStroke, carryOn } from "./stroke";

/**
 * Turns what the player does in Build into changes to the plan. A stroke
 * shows as it's drawn, and is made in one go when the button comes up.
 */
export const buildReducer = (state: BuildState, event: BuildEvent): BuildState => {
  const { cursor } = state;

  switch (event.type) {
    case "chooseTool":
      return { ...state, tool: event.tool, cursor: idle };
    case "chooseShape":
      return { ...state, shape: event.shape, tool: "build", cursor: idle };
    case "choosePaint":
      return {
        ...state,
        paint: event.paint,
        // Picking a colour to lay a path or take things away with means nothing, so it's to build with.
        tool: state.tool === "paint" ? "paint" : "build",
        cursor: idle,
      };
    case "pointerMove":
      return {
        ...state,
        cursor:
          cursor.kind === "stroke"
            ? { ...carryOn(state, cursor, event.pointer.ray), over: event.pointer }
            : { kind: "hover", ...event.pointer },
      };
    case "pointerDown":
      return {
        ...state,
        cursor: beginStroke(state, event.pointer) ?? { kind: "hover", ...event.pointer },
      };
    case "pointerUp": {
      if (cursor.kind !== "stroke") {
        return state;
      }

      const home = actOnHome(state.home, cursor.action);

      return {
        ...state,
        // Still pointing at what's now there, so the next click can be seen coming.
        cursor: cursor.over === null ? idle : { kind: "hover", ...cursor.over },
        home,
        edit:
          home === state.home
            ? state.edit
            : { serial: (state.edit?.serial ?? 0) + 1, action: cursor.action },
      };
    }
    case "pointerLeave":
      // A stroke that strays off the meadow carries on when it comes back.
      return { ...state, cursor: cursor.kind === "stroke" ? { ...cursor, over: null } : idle };
    case "cancel":
      return { ...state, cursor: idle };
    case "homeChanged":
      return event.home === state.home ? state : { ...state, home: event.home };
    case "furnishedChanged":
      return { ...state, furnished: event.furnished };
  }
};
