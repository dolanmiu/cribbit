import { useEffect } from "react";

import { nextOrder, waitingCount } from "@cribbit/crib";
import type { CribListing } from "@cribbit/crib/firestore";

import type { PopupBackend } from "../../popupBackend";
import { useNow } from "../../useNow";
import { CribHeader } from "./CribHeader/CribHeader";
import { CritterList } from "./CritterList/CritterList";
import { useWatchedCrib } from "./useWatchedCrib";

type OpenCribProps = {
  readonly backend: PopupBackend;
  readonly uid: string;
  readonly cribs: readonly CribListing[];
  readonly cribId: string;
  readonly onChoose: (cribId: string) => void;
};

/** How often the popup looks again at whose questions can still be answered. */
const lookEveryMs = 15_000;

/**
 * The crib shown, live: its critters, and work and answers sent to them
 * through the same writes the meadow makes. While it is open it keeps the
 * toolbar's count, so answering a question clears it at once rather than at
 * the background's next look.
 */
export const OpenCrib = ({ backend, uid, cribs, cribId, onChoose }: OpenCribProps) => {
  const crib = useWatchedCrib(backend, cribId);
  const nowMs = useNow(lookEveryMs);
  const waiting = typeof crib === "string" ? null : waitingCount(crib, nowMs);

  useEffect(() => {
    if (waiting !== null) {
      backend.showWaiting(waiting);
    }
  }, [backend, waiting]);

  return (
    <>
      <CribHeader cribId={cribId} cribs={cribs} onChoose={onChoose} waiting={waiting} />
      {crib === "loading" && <p className="crib-panel__note">Opening your crib…</p>}
      {crib === "failed" && (
        <p className="crib-panel__note" role="alert">
          Your crib didn't open. Check you're online, then open Cribbit again.
        </p>
      )}
      {typeof crib !== "string" && (
        <CritterList
          crib={crib}
          nowMs={nowMs}
          onAnswer={(critterId, questionId, answer) =>
            backend.answerQuestion(cribId, critterId, questionId, answer, uid)
          }
          // A new task goes to the back of the critter's queue as the popup last saw it.
          onQueue={(critterId, title) =>
            backend.queueTask(cribId, {
              id: crypto.randomUUID(),
              critterId,
              title,
              order: nextOrder(crib, critterId),
              createdBy: uid,
            })
          }
        />
      )}
    </>
  );
};
