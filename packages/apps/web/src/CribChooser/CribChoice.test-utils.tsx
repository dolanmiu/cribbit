import type { ReactNode } from "react";
import { vi } from "vitest";

import type { Account } from "../account/account";
import { AccountProvider } from "../account/AccountContext";
import { pip } from "../account/fakeAccounts.test-utils";
import { createFakePeople } from "../people/fakePeople.test-utils";
import type { People } from "../people/people";
import { type CribChoice, CribChoiceProvider } from "./CribChoiceContext";

/** A choice of crib whose every move is only recorded, over `people` (fake ones unless given). */
export const fakeCribChoice = ({
  people = createFakePeople().people,
}: { people?: People } = {}) => {
  return {
    people,
    openCrib: vi.fn<CribChoice["openCrib"]>(),
    foundCrib: vi.fn<CribChoice["foundCrib"]>(async () => {}),
    leaveCrib: vi.fn<CribChoice["leaveCrib"]>(),
    renameCrib: vi.fn<CribChoice["renameCrib"]>(async () => {}),
  } satisfies CribChoice;
};

/** Wraps a part of the meadow in a signed-in account and a choice of crib, as `CribChooser` does. */
export const InMeadow = ({
  children,
  account = pip,
  choice = fakeCribChoice(),
  mayHost = async () => false,
  signOut = () => {},
}: {
  children: ReactNode;
  account?: Account;
  choice?: CribChoice;
  mayHost?: () => Promise<boolean>;
  signOut?: () => void;
}) => {
  return (
    <AccountProvider value={{ account, signOut, mayHost }}>
      <CribChoiceProvider value={choice}>{children}</CribChoiceProvider>
    </AccountProvider>
  );
};
