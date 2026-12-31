import { afterEach, describe, expect, it, vi } from "vitest";

import { db, firestore, resetFirestore } from "@punktown/crib/testing/fakeFirestore";
import { seedCrib, storedAt } from "@punktown/crib/testing/seedCrib";

import { pip } from "../account/fakeAccounts.test-utils";
import { createFirestorePeople } from "./firestorePeople";
import type { Invite } from "./people";

vi.mock(
  "firebase/firestore",
  async () => (await import("@punktown/crib/testing/fakeFirestore")).firestore.module,
);

afterEach(resetFirestore);

const clover = { uid: "clover-uid", displayName: "Clover", photoUrl: "https://photo.example/c" };

describe("createFirestorePeople", () => {
  it("opens an invite into the crib, as its owner, for about a week", async () => {
    const people = createFirestorePeople(db);
    const invite = await people.openInvite({ cribId: "crib-1", name: "Mossbell Meadow" }, pip);

    expect(invite.code).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(invite.expiresAtMs - Date.now()).toBeGreaterThan(6.9 * 86_400_000);
    expect(invite.expiresAtMs - Date.now()).toBeLessThanOrEqual(7 * 86_400_000);
    expect(firestore.docs.get(`invites/${invite.code}`)).toMatchObject({
      cribId: "crib-1",
      cribName: "Mossbell Meadow",
      createdBy: pip.uid,
      createdByName: pip.displayName,
      createdAt: { seconds: 5 },
    });
    expect(await people.readInvite(invite.code)).toEqual(invite);
  });

  it("reads no invite for a code that was withdrawn, never was, or isn't one", async () => {
    const people = createFirestorePeople(db);
    const { code } = await people.openInvite({ cribId: "crib-1", name: "Mossbell Meadow" }, pip);

    await people.withdrawInvite(code);

    expect(await people.readInvite(code)).toBeNull();
    expect(await people.readInvite("AAAAAAAAAAAAAAAAAAAAAA")).toBeNull();
    expect(await people.readInvite("../cribs/crib-1")).toBeNull();
  });

  it("joins the invite's crib as a player, and leaves it again", async () => {
    const people = createFirestorePeople(db);
    const invite: Invite = {
      code: "invite-code-123456",
      cribId: "crib-1",
      cribName: "Mossbell Meadow",
      createdByName: "Pip",
      expiresAtMs: Date.now() + 60_000,
    };

    await people.join(invite, clover);

    expect(firestore.docs.get("cribs/crib-1/members/clover-uid")).toMatchObject({
      uid: "clover-uid",
      role: "player",
      displayName: "Clover",
      photoUrl: "https://photo.example/c",
      invite: "invite-code-123456",
      joinedAt: { seconds: 5 },
    });

    await people.removeMember("crib-1", "clover-uid");

    expect(firestore.docs.has("cribs/crib-1/members/clover-uid")).toBe(false);
  });

  it("follows the crib's own invites, the newest first", async () => {
    const people = createFirestorePeople(db);
    const opened = (code: string, cribId: string, expiresMs: number) =>
      firestore.docs.set(`invites/${code}`, {
        cribId,
        cribName: "Mossbell Meadow",
        createdBy: pip.uid,
        createdByName: "Pip",
        createdAt: storedAt(0),
        expiresAt: storedAt(expiresMs),
      });

    opened("older-code-0000000", "crib-1", 1_000);
    opened("newer-code-0000000", "crib-1", 2_000);
    opened("other-code-0000000", "crib-2", 3_000);
    const seen: (readonly Invite[])[] = [];
    const stop = people.watchInvites("crib-1", (invites) => seen.push(invites), vi.fn());

    expect(seen.at(-1)?.map(({ code }) => code)).toEqual([
      "newer-code-0000000",
      "older-code-0000000",
    ]);
    stop();
  });

  it("lists the cribs someone is in, by name", async () => {
    seedCrib("crib-1");
    firestore.docs.set(`cribs/crib-1/members/${pip.uid}`, {
      uid: pip.uid,
      role: "player",
      displayName: pip.displayName,
      joinedAt: storedAt(1_000),
    });

    expect(await createFirestorePeople(db).listCribs(pip.uid)).toEqual([
      expect.objectContaining({ cribId: "crib-1", name: "Mossbell Meadow", role: "player" }),
    ]);
  });
});
