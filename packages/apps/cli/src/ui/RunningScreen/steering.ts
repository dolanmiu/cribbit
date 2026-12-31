import type { Key } from "ink";

import { limits } from "@punktown/models";

import type { Steered, Steering } from "../../terminalSession";

/** A crewmate with a task under way, which the person can tell something or stop. */
export type AtWork = {
  readonly critterId: string;
  readonly name: string;
  readonly title: string;
};

/**
 * Where the person is in steering the work under way: pressing keys, typing
 * a message for an agent, or confirming a stop. `sending` is what's on its
 * way to the crib, until it lands and `notice` says how it went.
 */
export type SteeringState = {
  readonly mode: "keys" | "telling" | "stopping";
  /** The crewmate the keys steer, once someone has chosen one with Tab. */
  readonly chosen: string | null;
  readonly draft: string;
  readonly notice: string | null;
  readonly sending: { readonly critterId: string; readonly steering: Steering } | null;
};

export type SteeringEvent =
  | {
      readonly kind: "key";
      readonly input: string;
      readonly key: Pick<
        Key,
        "return" | "escape" | "tab" | "backspace" | "delete" | "ctrl" | "meta"
      >;
      readonly atWork: readonly AtWork[];
    }
  | { readonly kind: "steered"; readonly notice: string };

export const steeringStart: SteeringState = {
  mode: "keys",
  chosen: null,
  draft: "",
  notice: null,
  sending: null,
};

/** The crewmate the keys steer: the one chosen, while it works, or else the first at work. */
export const steeredOf = (
  { chosen }: Pick<SteeringState, "chosen">,
  atWork: readonly AtWork[],
): AtWork | null => atWork.find(({ critterId }) => critterId === chosen) ?? atWork[0] ?? null;

/** What typing adds to a message: what was typed, without control characters. */
const typed = (input: string): string => [...input].filter((char) => char >= " ").join("");

const toKeys = (state: SteeringState, notice: string | null = null): SteeringState => ({
  ...state,
  mode: "keys",
  draft: "",
  notice,
});

/** Typing a message: Enter sends it, Esc drops it. */
const whileTelling = (
  state: SteeringState,
  { input, key }: Extract<SteeringEvent, { kind: "key" }>,
  steered: AtWork,
): SteeringState => {
  if (key.escape) {
    return toKeys(state);
  }

  if (key.return) {
    const text = state.draft.trim();

    return text.length === 0
      ? toKeys(state)
      : {
          ...toKeys(state),
          sending: { critterId: steered.critterId, steering: { kind: "tell", text } },
        };
  }

  if (key.backspace || key.delete) {
    return { ...state, draft: state.draft.slice(0, -1) };
  }

  return key.ctrl || key.meta
    ? state
    : { ...state, draft: (state.draft + typed(input)).slice(0, limits.message) };
};

/** Confirming a stop: `s` again stops the work, any other key carries on. */
const whileStopping = (
  state: SteeringState,
  { input }: Extract<SteeringEvent, { kind: "key" }>,
  steered: AtWork,
): SteeringState =>
  input === "s"
    ? { ...toKeys(state), sending: { critterId: steered.critterId, steering: { kind: "stop" } } }
    : toKeys(state);

/** Pressing keys: `t` to tell, `s` to stop, Tab for the next crewmate at work. */
const whilePressing = (
  state: SteeringState,
  { input, key, atWork }: Extract<SteeringEvent, { kind: "key" }>,
  steered: AtWork,
): SteeringState => {
  if (key.tab) {
    const next = atWork[(atWork.indexOf(steered) + 1) % atWork.length];

    return { ...state, chosen: next.critterId, notice: null };
  }

  if (input === "t") {
    return { ...state, mode: "telling", chosen: steered.critterId, notice: null };
  }

  return input === "s"
    ? { ...state, mode: "stopping", chosen: steered.critterId, notice: null }
    : state;
};

/**
 * Steering the work under way from the keyboard. Something to send is left
 * in `sending` rather than sent from here, so this stays a pure function of
 * each key.
 */
export const steer = (state: SteeringState, event: SteeringEvent): SteeringState => {
  if (event.kind === "steered") {
    return { ...state, sending: null, notice: event.notice };
  }

  const steered = steeredOf(state, event.atWork);

  if (steered === null || state.sending !== null) {
    return state.mode === "keys" ? state : toKeys(state);
  }

  const by = { keys: whilePressing, telling: whileTelling, stopping: whileStopping }[state.mode];

  return by(state, event, steered);
};

/** What the terminal says once steering has landed, or not. */
export const noticeOf = (name: string, steering: Steering, steered: Steered): string =>
  steered === "over"
    ? `${name}'s task is already over.`
    : steered === "busy"
      ? `${name} hasn't heard your last message yet, or its task has just ended.`
      : steering.kind === "tell"
        ? `Your message is on its way to ${name}.`
        : `Asked ${name} to stop.`;
