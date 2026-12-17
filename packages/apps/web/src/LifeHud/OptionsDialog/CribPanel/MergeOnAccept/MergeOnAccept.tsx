import { useId, useState } from "react";

import type { CribSnapshot } from "../../../../crib/cribSnapshot";

type MergeOnAcceptProps = {
  readonly crib: CribSnapshot;
  readonly isOwner: boolean;
  readonly setMergeOnAccept: (on: boolean) => Promise<void>;
};

/**
 * The owner chooses whether accepting work delivered as a pull request merges
 * it too, so the household's one decision lands the work rather than leaving
 * someone to merge it on GitHub after. Merging lands code where everyone
 * works, so it's off until the owner turns it on, and everyone sees it. The
 * box shows the crib as stored, so it moves when the write comes back, for
 * every player at once.
 */
export const MergeOnAccept = ({ crib, isOwner, setMergeOnAccept }: MergeOnAcceptProps) => {
  const headingId = useId();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const choose = (on: boolean): void => {
    setSaving(true);
    setFailed(false);
    setMergeOnAccept(on)
      .catch(() => setFailed(true))
      .finally(() => setSaving(false));
  };

  return (
    <section aria-labelledby={headingId} className="crib-panel__merge">
      <h4 className="crib-panel__heading" id={headingId}>
        Accepted work
      </h4>
      <label className="crib-panel__check">
        <input
          checked={crib.mergeOnAccept}
          disabled={!isOwner || saving}
          onChange={(event) => choose(event.target.checked)}
          type="checkbox"
        />
        Merge a task's pull request when its work is accepted
      </label>
      <p className="options-panel__note">
        {crib.mergeOnAccept
          ? "The computer that opened it merges it with gh, the repository's usual way. If GitHub refuses, say for checks still running or a conflict, the work stays accepted and the task says why."
          : "Accepted work's pull request is left open, for someone to merge on GitHub."}
      </p>
      {!isOwner && <p className="options-panel__note">Only the crib's owner can change this.</p>}
      {failed && (
        <p className="options-panel__note" role="alert">
          Couldn't change whether accepted work is merged. Try again.
        </p>
      )}
    </section>
  );
};
