import { useState } from "react";

import { Button } from "@punktown/core/ui/components/button";

import type { CribSnapshot } from "../../../../crib/cribSnapshot";
import { useCribChoice } from "../../../../CribChooser/CribChoiceContext";

/**
 * A player's way out of a crib they were invited into. It asks once more in
 * place, since coming back takes a new invite, then closes the meadow and
 * opens their own crib. The owner has no such button: a crib can't be left
 * with nobody to run it.
 */
export const LeaveCrib = ({ crib }: { crib: CribSnapshot }) => {
  const { leaveCrib } = useCribChoice();
  const [asking, setAsking] = useState(false);
  const owner = crib.members.find(({ role }) => role === "owner");

  return (
    <section aria-label="Leaving" className="people-panel__leave">
      <p className="options-panel__note">
        Only {owner?.displayName ?? "its owner"}, who owns {crib.name}, can invite people or take
        anyone out.
      </p>
      {asking ? (
        <div className="people-panel__confirm" role="group" aria-label={`Leave ${crib.name}?`}>
          <p className="options-panel__note">
            You'll need a new invite to come back. Critters living in your checkouts stay behind,
            waiting for their terminal or desktop app.
          </p>
          <div className="people-panel__confirm-buttons">
            <Button onClick={() => leaveCrib(crib.cribId)} variant="destructive">
              Leave {crib.name}
            </Button>
            <Button onClick={() => setAsking(false)} variant="ghost">
              Stay
            </Button>
          </div>
        </div>
      ) : (
        <Button className="options-panel__submit" onClick={() => setAsking(true)} variant="outline">
          Leave {crib.name}
        </Button>
      )}
    </section>
  );
};
