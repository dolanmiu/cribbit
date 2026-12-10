import { useSignedIn } from "../../../account/AccountContext";
import type { CribSnapshot } from "../../../crib/cribSnapshot";
import { InviteLinks } from "./InviteLinks/InviteLinks";
import { LeaveCrib } from "./LeaveCrib/LeaveCrib";
import { MemberList } from "./MemberList/MemberList";

import "./peoplePanel.css";

type PeoplePanelProps = {
  readonly crib: CribSnapshot;
};

/**
 * Who shares the crib. Its owner asks people in with a link and can take
 * anyone out; everyone else can leave. Who is in it comes from the crib as
 * stored, so a join or a removal shows for every player at once.
 */
export const PeoplePanel = ({ crib }: PeoplePanelProps) => {
  const { account } = useSignedIn();
  const isOwner = crib.ownerUid === account.uid;

  return (
    <div className="options-panel">
      <header className="options-panel__header">
        <h3 className="options-panel__title">People</h3>
        <p className="options-panel__lede">
          Everyone in {crib.name} sees the same critters, walls and furniture, and can give the
          critters work.
        </p>
      </header>

      <MemberList crib={crib} isOwner={isOwner} />
      {isOwner ? <InviteLinks crib={crib} /> : <LeaveCrib crib={crib} />}
    </div>
  );
};
