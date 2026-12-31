import { useEffect, useId, useState } from "react";

import { Button } from "@punktown/core/ui/components/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@punktown/core/ui/components/item";

import { useSignedIn } from "../../../../account/AccountContext";
import type { CribSnapshot } from "../../../../crib/cribSnapshot";
import { useCribChoice } from "../../../../CribChooser/CribChoiceContext";
import { inviteLink } from "../../../../people/inviteLinks";
import type { Invite, People } from "../../../../people/people";
import { webAddress } from "../../../../services/webAddress";

const openUntil = new Intl.DateTimeFormat(undefined, {
  weekday: "short",
  day: "numeric",
  month: "short",
});

/**
 * The crib's invites still open, as the owner alone may list them, or `null`
 * until they've been read. One that has run out is left off: it can't let
 * anyone in.
 */
const useOpenInvites = (people: People, cribId: string): readonly Invite[] | null => {
  const [invites, setInvites] = useState<readonly Invite[] | null>(null);

  useEffect(
    () =>
      people.watchInvites(
        cribId,
        (all) => setInvites(all.filter(({ expiresAtMs }) => expiresAtMs > Date.now())),
        () => setInvites([]),
      ),
    [people, cribId],
  );

  return invites;
};

/** One open link, to copy again or close early. */
const InviteItem = ({ invite, people }: { invite: Invite; people: People }) => {
  const link = inviteLink(invite.code, webAddress());
  const [copied, setCopied] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const copy = () => {
    navigator.clipboard.writeText(link).then(
      () => {
        setProblem(null);
        setCopied(true);
      },
      () => setProblem("Couldn't copy it. Select the link and copy it yourself."),
    );
  };
  const withdraw = () => {
    people.withdrawInvite(invite.code).catch(() => setProblem("Couldn't withdraw it. Try again."));
  };

  return (
    <Item role="listitem" size="sm" variant="outline">
      <ItemContent className="min-w-0">
        <ItemTitle>Open until {openUntil.format(new Date(invite.expiresAtMs))}</ItemTitle>
        <ItemDescription className="people-panel__link">{link}</ItemDescription>
        {problem !== null && (
          <span className="people-panel__problem" role="alert">
            {problem}
          </span>
        )}
      </ItemContent>
      <ItemActions>
        <Button onClick={copy} size="sm" variant="outline">
          {copied ? "Copied" : "Copy link"}
        </Button>
        <Button onClick={withdraw} size="sm" variant="ghost">
          Withdraw
        </Button>
      </ItemActions>
    </Item>
  );
};

/**
 * The owner's links into the crib. Anyone signed in who opens one can join
 * until it runs out a week later, or until it's withdrawn, so a link can be
 * sent to a few friends at once.
 */
export const InviteLinks = ({ crib }: { crib: CribSnapshot }) => {
  const { account } = useSignedIn();
  const { people } = useCribChoice();
  const invites = useOpenInvites(people, crib.cribId);
  const [making, setMaking] = useState(false);
  const [failed, setFailed] = useState(false);
  const headingId = useId();

  const makeLink = () => {
    setMaking(true);
    setFailed(false);
    people
      .openInvite({ cribId: crib.cribId, name: crib.name }, account)
      .catch(() => setFailed(true))
      .finally(() => setMaking(false));
  };

  return (
    <section aria-labelledby={headingId} className="people-panel__invites">
      <h4 className="people-panel__heading" id={headingId}>
        Invite someone
      </h4>
      <p className="options-panel__note">
        Send them a link. Anyone signed in who opens it can join for a week, or until you withdraw
        it.
      </p>
      <Button className="options-panel__submit" disabled={making} onClick={makeLink}>
        Make an invite link
      </Button>
      {failed && (
        <p className="options-panel__note people-panel__problem" role="alert">
          The link didn't save. Try again.
        </p>
      )}
      {invites !== null && invites.length > 0 && (
        <ItemGroup aria-label="Open invite links" className="options-panel__list">
          {invites.map((invite) => (
            <InviteItem invite={invite} key={invite.code} people={people} />
          ))}
        </ItemGroup>
      )}
    </section>
  );
};
