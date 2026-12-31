import { useEffect } from "react";

import { firstOrder, nextOrder, waitingCount } from "@punktown/crib";
import type { CribListing } from "@punktown/crib/firestore";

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
 * The crib shown, live: its critters, and work, answers and reviews sent to
 * them through the same writes the meadow makes. While it is open it keeps
 * the toolbar's count, so answering a question or looking work over clears it
 * at once rather than at the background's next look.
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
      {crib === "loading" && <p className="crib-panel__note">Opening your town…</p>}
      {crib === "failed" && (
        <p className="crib-panel__note" role="alert">
          Your town didn't open. Check you're online, then open PunkTown again.
        </p>
      )}
      {typeof crib !== "string" && (
        <CritterList
          crib={crib}
          nowMs={nowMs}
          onAnswer={(critterId, questionId, answer) =>
            backend.answerQuestion(cribId, critterId, questionId, answer, uid)
          }
          // Work sent back goes first in its critter's queue as the popup last saw it.
          onReview={async (task, verdict, followUp) => {
            await backend.reviewTask(cribId, task.id, {
              verdict,
              uid,
              followUp:
                followUp === null || task.critterId === null
                  ? null
                  : {
                      id: crypto.randomUUID(),
                      title: followUp,
                      order: firstOrder(crib, task.critterId),
                    },
            });
          }}
          // A new task goes to the back of the critter's queue as the popup last saw it.
          onQueue={(critterId, title, { agent, scout, pullRequest }) =>
            backend.queueTask(cribId, {
              id: crypto.randomUUID(),
              critterId,
              title,
              order: nextOrder(crib, critterId),
              createdBy: uid,
              agent,
              scout,
              pullRequest,
            })
          }
        />
      )}
    </>
  );
};
