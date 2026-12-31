import { keyedAgents } from "@punktown/crib/keys";

import type { KeysAction } from "./keysCommand";

const agents = new Intl.ListFormat("en-GB", { type: "disjunction" }).format(
  keyedAgents.map(({ id }) => id),
);

const wrong = {
  add: `Say which agent it's for (${agents}) and what to call it: punktown keys add claude Work`,
  quota:
    "Say which key, and its quota: punktown keys quota Work 20, or punktown keys quota Work off",
  first: "Say which key: punktown keys first Work",
  remove: "Say which key: punktown keys remove Work",
} as const;

/** Reads `punktown keys`' arguments, or says what's wrong with them. A name needs no quotes, as a task doesn't. */
export const readKeysCommand = (args: readonly string[]): KeysAction | string => {
  const [action, ...rest] = args;

  switch (action) {
    case undefined:
      return { action: "list" };
    case "add": {
      const [agent, ...name] = rest;

      return keyedAgents.some(({ id }) => id === agent) && name.length > 0
        ? { action, agent, name: name.join(" ") }
        : wrong.add;
    }
    case "quota":
      return rest.length < 2
        ? wrong.quota
        : { action, name: rest.slice(0, -1).join(" "), amount: rest[rest.length - 1] };
    case "first":
    case "remove":
      return rest.length === 0 ? wrong[action] : { action, name: rest.join(" ") };
    default:
      return "Say what to do: punktown keys, or punktown keys add, quota, first or remove.";
  }
};
