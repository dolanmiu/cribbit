import { useState } from "react";

import { Button } from "@punktown/core/ui/components/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@punktown/core/ui/components/item";

import { useSignedIn } from "../../../../account/AccountContext";
import type { CribMember } from "../../../../crib/cribMember";
import type { CribSnapshot } from "../../../../crib/cribSnapshot";
import { useCribChoice } from "../../../../CribChooser/CribChoiceContext";
import { AccountIcon } from "../../../HudIcon";

type MemberListProps = {
  readonly crib: CribSnapshot;
  /** Whether the person looking owns the crib, and so may take others out of it. */
  readonly isOwner: boolean;
};

const joinedOn = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" });

/** What someone is in the crib, said under their name. */
const standing = (member: CribMember): string => {
  return member.role === "owner"
    ? "Owns the crib"
    : `Joined ${joinedOn.format(new Date(member.joinedAtMs))}`;
};

/**
 * Taking someone out asks once more first, in place, since they need a new
 * invite to come back.
 */
const RemoveMember = ({ crib, member }: { crib: CribSnapshot; member: CribMember }) => {
  const { people } = useCribChoice();
  const [asking, setAsking] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [failed, setFailed] = useState(false);

  const remove = () => {
    setRemoving(true);
    setFailed(false);
    people.removeMember(crib.cribId, member.uid).catch(() => {
      setRemoving(false);
      setFailed(true);
    });
  };

  if (!asking) {
    return (
      <Button
        aria-label={`Take ${member.displayName} out of the crib`}
        onClick={() => setAsking(true)}
        size="sm"
        variant="ghost"
      >
        Remove
      </Button>
    );
  }

  return (
    <>
      {failed && (
        <span className="people-panel__problem" role="alert">
          Couldn't remove them. Try again.
        </span>
      )}
      <Button disabled={removing} onClick={remove} size="sm" variant="destructive">
        Remove {member.displayName}
      </Button>
      <Button disabled={removing} onClick={() => setAsking(false)} size="sm" variant="ghost">
        Keep
      </Button>
    </>
  );
};

/** Everyone in the crib, the owner first; the owner can take anyone else out. */
export const MemberList = ({ crib, isOwner }: MemberListProps) => {
  const { account } = useSignedIn();

  return (
    <ItemGroup aria-label="People in the crib" className="options-panel__list">
      {crib.members.map((member) => (
        <Item key={member.uid} role="listitem" size="sm" variant="outline">
          <ItemMedia>
            <span aria-hidden className="people-panel__photo">
              {member.photoUrl === null ? (
                <AccountIcon />
              ) : (
                <img alt="" referrerPolicy="no-referrer" src={member.photoUrl} />
              )}
            </span>
          </ItemMedia>
          <ItemContent className="min-w-0">
            <ItemTitle>
              {member.displayName}
              {member.uid === account.uid && <span className="people-panel__you">(you)</span>}
            </ItemTitle>
            <ItemDescription>{standing(member)}</ItemDescription>
          </ItemContent>
          {isOwner && member.role !== "owner" && (
            <ItemActions>
              <RemoveMember crib={crib} member={member} />
            </ItemActions>
          )}
        </Item>
      ))}
    </ItemGroup>
  );
};
