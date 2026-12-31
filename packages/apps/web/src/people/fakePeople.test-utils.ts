import { vi } from "vitest";

import type { CribListing } from "@punktown/crib/firestore";

import { pip } from "../account/fakeAccounts.test-utils";
import type { Invite, People } from "./people";

/** Pip's own sample crib, as a list of their cribs shows it. */
export const pipsCrib: CribListing = {
  cribId: "crib-1",
  name: "Mossbell Meadow",
  role: "owner",
  joinedAtMs: 1_000,
  ownerName: pip.displayName,
};

/** An open invite into Clover's crib, as its link would read. */
export const cloversInvite: Invite = {
  code: "clovers-invite-code-1",
  cribId: "clovers-crib",
  cribName: "Thistle Hollow",
  createdByName: "Clover",
  expiresAtMs: Date.now() + 86_400_000,
};

/**
 * People held in memory, standing in for Firestore: the cribs the signed-in
 * person is in, and the invites into them. Joining adds the crib to their
 * list, leaving takes it off, and each crib's invites come back to whoever
 * watches them, as Firestore's listeners would.
 */
export const createFakePeople = (
  cribs: readonly CribListing[] = [pipsCrib],
  invites: readonly Invite[] = [cloversInvite],
) => {
  let listed = [...cribs];
  const open = new Map(invites.map((invite) => [invite.code, invite]));
  const watchers = new Set<{ cribId: string; onChange: (invites: readonly Invite[]) => void }>();
  const notify = () => {
    for (const { cribId, onChange } of watchers) {
      onChange([...open.values()].filter((invite) => invite.cribId === cribId).reverse());
    }
  };
  let opened = 0;

  const people = {
    listCribs: vi.fn<People["listCribs"]>(async () => listed),
    readInvite: vi.fn<People["readInvite"]>(async (code) => open.get(code) ?? null),
    join: vi.fn<People["join"]>(async (invite) => {
      listed = [
        ...listed,
        {
          cribId: invite.cribId,
          name: invite.cribName,
          role: "player",
          joinedAtMs: Date.now(),
          ownerName: invite.createdByName,
        },
      ];
    }),
    removeMember: vi.fn<People["removeMember"]>(async (cribId, uid) => {
      if (uid === pip.uid) {
        listed = listed.filter((crib) => crib.cribId !== cribId);
      }
    }),
    openInvite: vi.fn<People["openInvite"]>(async ({ cribId, name }, owner) => {
      opened += 1;
      const invite: Invite = {
        code: `opened-invite-code-${opened}`,
        cribId,
        cribName: name,
        createdByName: owner.displayName,
        expiresAtMs: Date.now() + 7 * 86_400_000,
      };

      open.set(invite.code, invite);
      notify();

      return invite;
    }),
    withdrawInvite: vi.fn<People["withdrawInvite"]>(async (code) => {
      open.delete(code);
      notify();
    }),
    watchInvites: vi.fn<People["watchInvites"]>((cribId, onChange) => {
      const watcher = { cribId, onChange };

      watchers.add(watcher);
      notify();

      return () => watchers.delete(watcher);
    }),
  } satisfies People;

  return {
    people,
    /** Changes the cribs they're in, as another tab's join or the owner's removal would. */
    setCribs(next: readonly CribListing[]) {
      listed = [...next];
    },
  };
};
