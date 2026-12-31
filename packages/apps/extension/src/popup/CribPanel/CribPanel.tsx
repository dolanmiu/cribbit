import { Button } from "@punktown/core/ui/components/button";

import type { PopupBackend } from "../popupBackend";
import { OpenCrib } from "./OpenCrib/OpenCrib";
import { useChosenCrib } from "./useChosenCrib";

import "./cribPanel.css";

type CribPanelProps = {
  readonly backend: PopupBackend;
  readonly uid: string;
};

/**
 * The popup for someone signed in: the crib they chose, or what to do
 * without one, with the way to the whole meadow and out again always at the
 * bottom.
 */
export const CribPanel = ({ backend, uid }: CribPanelProps) => {
  const { choice, choose } = useChosenCrib(backend, uid);

  return (
    <div className="crib-panel">
      {choice.kind === "loading" && <p className="crib-panel__note">Finding your towns…</p>}
      {choice.kind === "failed" && (
        <p className="crib-panel__note" role="alert">
          Your towns didn't load. Check you're online, then open PunkTown again.
        </p>
      )}
      {choice.kind === "chosen" && choice.cribId === null && (
        <p className="crib-panel__note">
          You're not in a town yet. Open the meadow to start one, or ask for an invite.
        </p>
      )}
      {choice.kind === "chosen" && choice.cribId !== null && (
        <OpenCrib
          backend={backend}
          cribId={choice.cribId}
          cribs={choice.cribs}
          onChoose={choose}
          uid={uid}
        />
      )}
      <footer className="crib-panel__footer">
        <Button onClick={backend.openMeadow} variant="secondary">
          Open the meadow
        </Button>
        <Button
          onClick={() => {
            backend.signOut().catch(() => undefined);
          }}
          variant="ghost"
        >
          Sign out
        </Button>
      </footer>
    </div>
  );
};
