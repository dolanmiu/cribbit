import { useEffect, useId, useState } from "react";

import { Badge } from "@punktown/core/ui/components/badge";
import { Button } from "@punktown/core/ui/components/button";
import type { CribListing } from "@punktown/crib/firestore";

import { useSignedIn } from "../../../../account/AccountContext";
import { useCribChoice } from "../../../../CribChooser/CribChoiceContext";

/** Whose a crib is, as the list says it. */
const whose = (crib: CribListing): string => {
  return crib.role === "owner" ? "Yours" : `${crib.ownerName}'s`;
};

/**
 * Every crib they're in, to move between: their own and those they were
 * invited into. Opening another closes this meadow and opens that one.
 * Someone so far only in other people's cribs can make one of their own.
 */
export const YourCribs = ({ openCribId }: { openCribId: string }) => {
  const { account } = useSignedIn();
  const { people, openCrib, foundCrib } = useCribChoice();
  const [cribs, setCribs] = useState<readonly CribListing[] | null>(null);
  const [founding, setFounding] = useState(false);
  const [failed, setFailed] = useState(false);
  const headingId = useId();

  useEffect(() => {
    let current = true;

    people.listCribs(account.uid).then(
      (listed) => current && setCribs(listed),
      () => current && setCribs([]),
    );

    return () => {
      current = false;
    };
  }, [people, account.uid]);

  const found = () => {
    setFounding(true);
    setFailed(false);
    foundCrib().catch(() => {
      setFounding(false);
      setFailed(true);
    });
  };

  if (cribs === null) {
    return null;
  }

  return (
    <section aria-labelledby={headingId} className="crib-panel__cribs">
      <h4 className="crib-panel__heading" id={headingId}>
        Your cribs
      </h4>
      <ul className="crib-panel__places">
        {cribs.map((crib) => (
          <li className="crib-panel__place" key={crib.cribId}>
            <span>
              <span className="crib-panel__critter">{crib.name}</span>{" "}
              <span className="crib-panel__where">{whose(crib)}</span>
            </span>
            {crib.cribId === openCribId ? (
              <Badge variant="outline">Open now</Badge>
            ) : (
              <Button
                aria-label={`Open ${crib.name}, ${whose(crib)}`}
                onClick={() => openCrib(crib.cribId)}
                size="sm"
                variant="outline"
              >
                Open
              </Button>
            )}
          </li>
        ))}
      </ul>
      {!cribs.some(({ role }) => role === "owner") && (
        <Button
          className="options-panel__submit"
          disabled={founding}
          onClick={found}
          variant="outline"
        >
          Make a crib of your own
        </Button>
      )}
      {failed && (
        <p className="options-panel__note" role="alert">
          Your crib couldn't be made. Try again.
        </p>
      )}
    </section>
  );
};
