import { useEffect, useState } from "react";

import { useSignedIn } from "../../account/AccountContext";
import { MeadowNotice, MeadowPage } from "../../MeadowBackdrop/MeadowBackdrop";
import { MeadowCard } from "../../MeadowBackdrop/MeadowCard/MeadowCard";
import type { Invite, People } from "../../people/people";

/** Where answering an invite has got to. */
type JoinState =
  | { readonly kind: "reading" }
  /** The link couldn't be read at all, most likely for want of a connection. */
  | { readonly kind: "unreadable" }
  /** Withdrawn, or never a real invite. */
  | { readonly kind: "missing" }
  | { readonly kind: "expired"; readonly invite: Invite }
  | { readonly kind: "member"; readonly invite: Invite }
  | {
      readonly kind: "open";
      readonly invite: Invite;
      readonly joining: boolean;
      readonly failed: boolean;
    };

type JoinPageProps = {
  readonly code: string;
  readonly people: People;
  /** Opens a crib once the invite is answered: the one joined, or with `null` their own. */
  readonly onOpen: (cribId: string | null) => void;
};

/** Reads the invite and whether they're already in its crib, at once. */
const useInvite = (people: People, code: string, uid: string) => {
  const [state, setState] = useState<JoinState>({ kind: "reading" });

  useEffect(() => {
    let current = true;

    Promise.all([people.readInvite(code), people.listCribs(uid)]).then(
      ([invite, cribs]) => {
        if (!current) {
          return;
        }

        if (invite === null) {
          setState({ kind: "missing" });
        } else if (cribs.some(({ cribId }) => cribId === invite.cribId)) {
          setState({ kind: "member", invite });
        } else if (invite.expiresAtMs <= Date.now()) {
          setState({ kind: "expired", invite });
        } else {
          setState({ kind: "open", invite, joining: false, failed: false });
        }
      },
      () => current && setState({ kind: "unreadable" }),
    );

    return () => {
      current = false;
    };
  }, [people, code, uid]);

  return [state, setState] as const;
};

/** A card that only says how things stand, and sends them on to their own crib. */
const Dead = ({ title, lede, onOpen }: { title: string; lede: string; onOpen: () => void }) => {
  return (
    <MeadowPage>
      <MeadowCard
        action={{ label: "Go to your crib", onPress: onOpen }}
        lede={lede}
        note=""
        title={title}
      />
    </MeadowPage>
  );
};

/**
 * What an invite link opens once someone has signed in: whose crib it is,
 * and a button to join it. Joining writes their own membership with the
 * invite's code, which the rules accept only while the invite is open and
 * belongs to that crib; then the meadow opens on it. "Not now" goes on to
 * their own crib and leaves the invite for later.
 */
export const JoinPage = ({ code, people, onOpen }: JoinPageProps) => {
  const { account } = useSignedIn();
  const [state, setState] = useInvite(people, code, account.uid);
  const toOwn = () => onOpen(null);

  if (state.kind === "reading") {
    return <MeadowNotice>Opening the invite…</MeadowNotice>;
  }

  if (state.kind === "unreadable") {
    return (
      <Dead
        lede="Check your connection, then open the link again."
        onOpen={toOwn}
        title="The invite couldn't be read"
      />
    );
  }

  if (state.kind === "missing") {
    return (
      <Dead
        lede="Whoever sent it may have withdrawn it. Ask them for a new link."
        onOpen={toOwn}
        title="This invite isn't open"
      />
    );
  }

  const { invite } = state;

  if (state.kind === "expired") {
    return (
      <Dead
        lede={`Invites last a week. Ask ${invite.createdByName} for a new link.`}
        onOpen={toOwn}
        title="This invite has run out"
      />
    );
  }

  if (state.kind === "member") {
    return (
      <MeadowPage>
        <MeadowCard
          action={{ label: `Open ${invite.cribName}`, onPress: () => onOpen(invite.cribId) }}
          lede={`${invite.createdByName} asked you in, and you're already there.`}
          note=""
          title={`You're in ${invite.cribName}`}
        />
      </MeadowPage>
    );
  }

  const join = () => {
    setState({ ...state, joining: true, failed: false });
    people.join(invite, account).then(
      () => onOpen(invite.cribId),
      () => setState({ ...state, joining: false, failed: true }),
    );
  };

  return (
    <MeadowPage>
      <MeadowCard
        action={{ label: `Join ${invite.cribName}`, onPress: join, disabled: state.joining }}
        aside={{ label: "Not now", onPress: toOwn, disabled: state.joining }}
        lede={`${invite.createdByName} has asked you into ${invite.cribName}. You'll share its critters, walls and furniture with everyone there.`}
        note={state.failed ? "That didn't go through. Try again." : state.joining ? "Joining…" : ""}
        noteTone={state.failed ? "error" : undefined}
        title={`Join ${invite.cribName}?`}
      />
    </MeadowPage>
  );
};
