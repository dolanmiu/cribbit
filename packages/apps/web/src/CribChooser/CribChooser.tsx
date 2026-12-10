import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useSignedIn } from "../account/AccountContext";
import type { CribStore } from "../crib/cribSnapshot";
import { MeadowNotice } from "../MeadowBackdrop/MeadowBackdrop";
import type { People } from "../people/people";
import { type CribChoice, CribChoiceProvider } from "./CribChoiceContext";
import { CribGate } from "./CribGate/CribGate";
import { JoinPage } from "./JoinPage/JoinPage";
import { rememberCrib, rememberedCrib } from "./rememberedCrib";

/** What the signed-in person is doing about their cribs. */
type Stage =
  /** Answering the invite the page was opened with. */
  | { readonly kind: "joining"; readonly code: string }
  | { readonly kind: "open"; readonly preferred: string | null }
  /** Leaving a crib, once the meadow over it has closed. */
  | { readonly kind: "leaving"; readonly cribId: string };

type CribChooserProps = {
  readonly cribs: CribStore;
  readonly people: People;
  /** The invite the page was opened with, which is asked about before any crib opens. */
  readonly inviteCode: string | null;
  /** Says the invite has been answered, so the page's address can stop carrying it. */
  readonly onInviteAnswered: () => void;
};

/** Reports a leaving the rules turned down, which leaves them in the crib. */
const reportFailedLeave = (error: unknown) => {
  console.error("Leaving the crib didn't save.", error);
};

/**
 * Takes them out of the crib only once the meadow over it has gone, so the
 * tab's runner has already stopped while it still could: a runner's own
 * removal needs its person to be in the crib. Writes go out in the order
 * they're made, so the membership goes after it.
 */
const Leaving = ({
  cribId,
  people,
  onLeft,
}: {
  cribId: string;
  people: People;
  onLeft: () => void;
}) => {
  const { account } = useSignedIn();
  const started = useRef(false);

  useEffect(() => {
    if (started.current) {
      return;
    }

    started.current = true;
    people.removeMember(cribId, account.uid).catch(reportFailedLeave).finally(onLeft);
  }, [people, cribId, account.uid, onLeft]);

  return <MeadowNotice>Leaving the crib…</MeadowNotice>;
};

/**
 * Which of the signed-in person's cribs is open. Someone may be in several:
 * their own, and any they've been invited into. An invite link is answered
 * first; otherwise the crib they chose last on this browser opens, or their
 * own. Opening another closes the meadow and opens it afresh, so nothing of
 * one crib lingers in the next.
 */
export const CribChooser = ({ cribs, people, inviteCode, onInviteAnswered }: CribChooserProps) => {
  const { account } = useSignedIn();
  const { uid } = account;
  const [stage, setStage] = useState<Stage>(() =>
    inviteCode === null
      ? { kind: "open", preferred: rememberedCrib(uid) }
      : { kind: "joining", code: inviteCode },
  );
  // Each opening is a fresh meadow, even of the crib already open.
  const [visit, setVisit] = useState(0);

  const openCrib = useCallback(
    (cribId: string | null) => {
      rememberCrib(uid, cribId);
      setStage({ kind: "open", preferred: cribId });
      setVisit((count) => count + 1);
    },
    [uid],
  );
  const openOwn = useCallback(() => openCrib(null), [openCrib]);
  const choice = useMemo(
    (): CribChoice => ({
      people,
      openCrib,
      foundCrib: async () => openCrib(await cribs.foundCrib(account)),
      leaveCrib: (cribId) => setStage({ kind: "leaving", cribId }),
      renameCrib: (cribId, name) => cribs.renameCrib(cribId, name),
    }),
    [people, openCrib, cribs, account],
  );

  if (stage.kind === "joining") {
    return (
      <JoinPage
        code={stage.code}
        onOpen={(cribId) => {
          onInviteAnswered();
          // Turning an invite down for now leaves whichever crib they chose last.
          openCrib(cribId ?? rememberedCrib(uid));
        }}
        people={people}
      />
    );
  }

  if (stage.kind === "leaving") {
    return <Leaving cribId={stage.cribId} onLeft={openOwn} people={people} />;
  }

  return (
    <CribChoiceProvider value={choice}>
      <CribGate cribs={cribs} key={visit} preferred={stage.preferred} />
    </CribChoiceProvider>
  );
};
