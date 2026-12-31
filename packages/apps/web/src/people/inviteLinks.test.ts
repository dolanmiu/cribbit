import { describe, expect, it } from "vitest";

import { inviteCodeIn, inviteLink, newInviteCode } from "./inviteLinks";

describe("invite links", () => {
  it("makes a fresh, URL-safe code each time", () => {
    const codes = new Set(Array.from({ length: 50 }, newInviteCode));

    expect(codes.size).toBe(50);
    for (const code of codes) {
      expect(code).toMatch(/^[A-Za-z0-9_-]{22}$/);
    }
  });

  it("reads back the code its link carries, and nothing from any other page", () => {
    const code = newInviteCode();

    expect(inviteLink(code, "https://punktown.example")).toBe(
      `https://punktown.example/join/${code}`,
    );
    expect(inviteCodeIn(`/join/${code}`)).toBe(code);
    expect(inviteCodeIn(`/join/${code}/`)).toBe(code);
    expect(inviteCodeIn("/")).toBeNull();
    expect(inviteCodeIn("/join")).toBeNull();
    expect(inviteCodeIn("/join/short")).toBeNull();
    expect(inviteCodeIn(`/join/${code}/more`)).toBeNull();
    expect(inviteCodeIn(`/connect/${code}`)).toBeNull();
  });
});
