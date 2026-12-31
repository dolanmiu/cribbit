import { randomUUID } from "node:crypto";

import {
  type AgentKey,
  amountWords,
  keyedAgents,
  keyNamed,
  type KeyStore,
  quotaFrom,
  quotaUnitOf,
  usageOf,
  usageWords,
  usedFirst,
  whyNotNamed,
  whyNotSecret,
  withQuota,
} from "@punktown/crib/keys";
import { monthOf, monthWords, type SpendLedger } from "@punktown/crib/spending";

/** What someone asked `punktown keys` to do. */
export type KeysAction =
  | { readonly action: "list" }
  | { readonly action: "add"; readonly agent: string; readonly name: string }
  /** `amount` as they wrote it, such as "20", "5M" or "off". */
  | { readonly action: "quota"; readonly name: string; readonly amount: string }
  | { readonly action: "first" | "remove"; readonly name: string };

/** What `punktown keys` reaches outside itself, so tests can stand in for each. */
export type KeysCommandServices = {
  readonly store: KeyStore;
  readonly ledger: Pick<SpendLedger, "read">;
  /** Asks for the key itself, unseen, or `null` if they think better of it. */
  readonly askSecret: (question: string) => Promise<string | null>;
  readonly now: () => number;
  readonly print: (line: string) => void;
};

const agentLabel = (agent: string): string =>
  keyedAgents.find(({ id }) => id === agent)?.label ?? agent;

/** How to write a quota for `agent`, by what it says of its spending. */
const quotaHint = (agent: string): string =>
  quotaUnitOf(agent) === "USD"
    ? "in dollars, such as 20"
    : `in tokens, such as 5M, since ${agentLabel(agent)} doesn't say what its work costs`;

const standingNotes = { fine: "", nearly: " (nearly gone)", spent: " (used up)" } as const;

const list = async ({ store, ledger, now, print }: KeysCommandServices): Promise<number> => {
  const keys = await store.list();

  if (keys.length === 0) {
    print(
      "No API keys are added here, so each agent signs in by itself. Add one with punktown keys add claude <name>.",
    );
    return 0;
  }

  const month = monthOf(now());
  const entries = await ledger.read(month);
  const width = Math.max(...keys.map(({ name }) => name.length));
  const agents = Math.max(...keys.map(({ agent }) => agentLabel(agent).length));

  print(
    `API keys here, used in this order, and what each has been used for in ${monthWords(month)}:`,
  );
  keys.forEach((key) => {
    const usage = usageOf(key, entries);
    const { unsaid, standing } = usage;
    const gap =
      unsaid === 0 ? "" : `, and ${unsaid} more ${unsaid === 1 ? "call" : "calls"} that didn't say`;

    print(
      `  ${key.name.padEnd(width)}  ${agentLabel(key.agent).padEnd(agents)}  ` +
        `${usageWords(key, usage)}${gap}${standingNotes[standing]}`,
    );
  });

  return 0;
};

const add = async (
  { agent, name }: { readonly agent: string; readonly name: string },
  { store, askSecret, print }: KeysCommandServices,
): Promise<number> => {
  const keys = await store.list();
  const why = whyNotNamed(keys, name);

  if (why !== null) {
    print(why);
    return 1;
  }

  const secret = await askSecret(`${agentLabel(agent)} API key (it won't show): `);

  if (secret === null) {
    print("Nothing was added.");
    return 1;
  }

  const wrong = whyNotSecret(secret);

  if (wrong !== null) {
    print(wrong);
    return 1;
  }

  const id = randomUUID();
  const key: AgentKey = { id, name: name.trim(), agent, quota: null };

  await store.save([...keys, key], { [id]: secret.trim() });
  print(
    `Added “${key.name}” for ${agentLabel(agent)}, on this computer only. It has no quota yet: ` +
      `set one ${quotaHint(agent)}, with punktown keys quota "${key.name}" <amount>.`,
  );

  return 0;
};

/** Does something to the key called `name`, or says there's none. */
const withKey = async (
  name: string,
  { store, print }: KeysCommandServices,
  change: (key: AgentKey, keys: readonly AgentKey[]) => Promise<number>,
): Promise<number> => {
  const keys = await store.list();
  const key = keyNamed(keys, name);

  if (key === null) {
    print(`There's no key called “${name}”. Run punktown keys to list them.`);
    return 1;
  }

  return change(key, keys);
};

const setQuota = (name: string, amount: string, services: KeysCommandServices): Promise<number> =>
  withKey(name, services, async (key, keys) => {
    const unit = quotaUnitOf(key.agent);
    const quota = amount === "off" || unit === null ? null : quotaFrom(amount, unit);

    if (amount !== "off" && quota === null) {
      services.print(`Give the quota ${quotaHint(key.agent)}, or off for none.`);
      return 1;
    }

    await services.store.save(withQuota(keys, key.id, quota));
    services.print(
      quota === null
        ? `“${key.name}” has no quota.`
        : `“${key.name}” may be used for ${amountWords(quota.limit, quota.unit)} a month.`,
    );

    return 0;
  });

/**
 * `punktown keys`: the API keys this computer's agents use, how far through
 * its quota each is, and adding, ordering and forgetting them. The desktop
 * app shares them, and every runner here uses a change from its next call.
 */
export const runKeysCommand = async (
  asked: KeysAction,
  services: KeysCommandServices,
): Promise<number> => {
  const { store, print } = services;

  switch (asked.action) {
    case "list":
      return list(services);
    case "add":
      return add(asked, services);
    case "quota":
      return setQuota(asked.name, asked.amount, services);
    case "first":
      return withKey(asked.name, services, async (key, keys) => {
        await store.save(usedFirst(keys, key.id));
        print(`“${key.name}” is used before any other ${agentLabel(key.agent)} key.`);
        return 0;
      });
    case "remove":
      return withKey(asked.name, services, async (key, keys) => {
        await store.save(keys.filter(({ id }) => id !== key.id));
        print(
          `Forgot “${key.name}”. It still works elsewhere, until you revoke it with its provider.`,
        );
        return 0;
      });
  }
};
