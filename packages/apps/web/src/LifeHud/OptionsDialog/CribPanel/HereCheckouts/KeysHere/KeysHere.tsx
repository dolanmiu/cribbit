import { useCallback, useEffect, useId, useState } from "react";

import { Button } from "@punktown/core/ui/components/button";
import { type AgentKey, type KeyStore, usedFirst, withQuota } from "@punktown/crib/keys";
import type { SpendLedger } from "@punktown/crib/spending";

import { useMonthSpending } from "../useMonthSpending";
import { AddKey } from "./AddKey/AddKey";
import { KeyRow } from "./KeyRow/KeyRow";

import "./keysHere.css";

type KeysHereProps = {
  readonly keys: KeyStore;
  readonly spending: Pick<SpendLedger, "read">;
};

/**
 * The API keys this computer's agents use, its terminals' included: how far
 * through its quota for the month each is, and adding, ordering and
 * forgetting them. A key is typed in once and never shown again.
 */
export const KeysHere = ({ keys: store, spending }: KeysHereProps) => {
  const labelId = useId();
  const [keys, setKeys] = useState<readonly AgentKey[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const { entries } = useMonthSpending(spending);

  const read = useCallback(
    () =>
      store.list().then(setKeys, () => setProblem("This computer's API keys couldn't be read.")),
    [store],
  );

  useEffect(() => {
    void read();
  }, [read]);

  /** Keeps `next`, and shows what was kept; a change that didn't save leaves the list as it was. */
  const save = async (
    next: readonly AgentKey[],
    secrets?: Readonly<Record<string, string>>,
  ): Promise<boolean> => {
    setProblem(null);

    try {
      await store.save(next, secrets);
      await read();
      return true;
    } catch {
      setProblem("That didn't save. Try again.");
      return false;
    }
  };

  return (
    <div aria-labelledby={labelId} className="here-checkouts__agent" role="group">
      <span className="here-checkouts__label" id={labelId}>
        API keys
      </span>
      <p className="options-panel__note">
        Each is used until its quota for the month is gone, then the next for that agent. With none
        left, work waits. They stay on this computer, and an agent with none added signs in by
        itself.
      </p>
      {keys !== null && keys.length > 0 && (
        <ul className="crib-panel__places">
          {keys.map((key) => (
            <KeyRow
              entries={entries ?? []}
              isFirst={keys.find(({ agent }) => agent === key.agent)?.id === key.id}
              key={key.id}
              keyHere={key}
              onQuota={(quota) => save(withQuota(keys, key.id, quota))}
              onRemove={() => save(keys.filter(({ id }) => id !== key.id))}
              onUseFirst={() => save(usedFirst(keys, key.id))}
            />
          ))}
        </ul>
      )}
      {problem !== null && (
        <p className="options-panel__note" role="alert">
          {problem}
        </p>
      )}
      {keys !== null &&
        (adding ? (
          <AddKey
            keys={keys}
            onAdd={async (key, secret) => {
              if (await save([...keys, key], { [key.id]: secret })) {
                setAdding(false);
              }
            }}
            onCancel={() => setAdding(false)}
          />
        ) : (
          <Button className="keys-here__add" onClick={() => setAdding(true)} variant="outline">
            Add an API key…
          </Button>
        ))}
    </div>
  );
};
