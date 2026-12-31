import { type FormEvent, useId, useState } from "react";

import { Button } from "@punktown/core/ui/components/button";
import { Input } from "@punktown/core/ui/components/input";
import { Label } from "@punktown/core/ui/components/label";
import {
  type AgentKey,
  keyedAgents,
  type Quota,
  quotaFrom,
  quotaUnitOf,
  usageOf,
  usageWords,
} from "@punktown/crib/keys";
import type { SpendEntry } from "@punktown/crib/spending";

/** What's said beside a key's usage, so its standing never rests on the bar's colour alone. */
const standingWords = {
  fine: null,
  nearly: "Nearly gone",
  spent: "Used up until next month",
} as const;

type KeyRowProps = {
  readonly keyHere: AgentKey;
  /** This month's calls on this computer. */
  readonly entries: readonly SpendEntry[];
  /** Whether it's already used before its agent's other keys. */
  readonly isFirst: boolean;
  readonly onQuota: (quota: Quota | null) => Promise<boolean>;
  readonly onUseFirst: () => Promise<boolean>;
  readonly onRemove: () => Promise<boolean>;
};

/** One API key: how far through its quota for the month it is, and changing that quota. */
export const KeyRow = ({
  keyHere,
  entries,
  isFirst,
  onQuota,
  onUseFirst,
  onRemove,
}: KeyRowProps) => {
  const { name, agent, quota } = keyHere;
  const usage = usageOf(keyHere, entries);
  const { share, standing, unsaid } = usage;
  const unit = quotaUnitOf(agent);
  const quotaId = useId();
  const [wrong, setWrong] = useState(false);
  const [removing, setRemoving] = useState(false);
  const words = usageWords(keyHere, usage);
  const percent = Math.min(100, Math.floor((share ?? 0) * 100));

  const change = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const text = String(new FormData(event.currentTarget).get("quota")).trim();
    const next = text === "" || unit === null ? null : quotaFrom(text, unit);

    setWrong(text !== "" && next === null);

    if (text === "" || next !== null) {
      void onQuota(next);
    }
  };

  return (
    <li className="key-row">
      <div className="key-row__head">
        <span>
          <span className="crib-panel__critter">{name}</span>{" "}
          <span className="key-row__agent">
            {keyedAgents.find(({ id }) => id === agent)?.label ?? agent}
          </span>
        </span>
        <span className="key-row__actions">
          {!isFirst && !removing && (
            <Button onClick={() => void onUseFirst()} size="sm" variant="ghost">
              Use first
            </Button>
          )}
          {removing ? (
            <>
              <Button onClick={() => void onRemove()} size="sm" variant="destructive">
                Forget “{name}”
              </Button>
              <Button onClick={() => setRemoving(false)} size="sm" variant="ghost">
                Keep it
              </Button>
            </>
          ) : (
            <Button
              aria-label={`Remove ${name}`}
              onClick={() => setRemoving(true)}
              size="sm"
              variant="ghost"
            >
              Remove
            </Button>
          )}
        </span>
      </div>
      {share !== null && (
        <div
          aria-label={`${name}'s quota used`}
          aria-valuemax={100}
          aria-valuemin={0}
          aria-valuenow={percent}
          aria-valuetext={words}
          className="key-row__meter"
          data-standing={standing}
          role="meter"
        >
          <span style={{ inlineSize: `${percent}%` }} />
        </div>
      )}
      <p className="key-row__usage">
        {words}
        {standingWords[standing] !== null && (
          <strong data-standing={standing}> {standingWords[standing]}</strong>
        )}
      </p>
      {unsaid > 0 && (
        <p className="options-panel__note">
          {`${unsaid} more ${unsaid === 1 ? "call" : "calls"} didn't say.`}
        </p>
      )}
      <form className="key-row__quota" noValidate onSubmit={change}>
        <Label htmlFor={quotaId}>
          {unit === "USD" ? "Quota a month, in dollars" : "Quota a month, in tokens"}
        </Label>
        <div className="crib-panel__name-row">
          <Input
            aria-invalid={wrong || undefined}
            autoComplete="off"
            defaultValue={quota === null ? "" : quota.limit.toLocaleString("en")}
            id={quotaId}
            key={quota?.limit}
            name="quota"
            placeholder={unit === "USD" ? "None, or such as 20" : "None, or such as 5M"}
          />
          <Button aria-label={`Set ${name}'s quota`} type="submit" variant="outline">
            Set
          </Button>
        </div>
        {wrong && (
          <p className="options-panel__note" role="alert">
            {unit === "USD"
              ? "Write it in dollars, such as 20."
              : "Write it in tokens, such as 5M."}
          </p>
        )}
      </form>
    </li>
  );
};
