import { useEffect, useState } from "react";

import { CribPanel } from "./CribPanel/CribPanel";
import type { Account, PopupBackend } from "./popupBackend";
import { SignInCard } from "./SignInCard/SignInCard";

import "./popup.css";

/**
 * The toolbar popup: a small window onto someone's crib, to see at a glance
 * what each critter is doing, answer what they ask and give them work without
 * opening the meadow. It shows nothing until Auth knows who is signed in, so
 * it never flashes the sign-in card at someone who is.
 */
export const PopupApp = ({ backend }: { backend: PopupBackend }) => {
  const [account, setAccount] = useState<Account | null | undefined>(undefined);

  useEffect(() => backend.watchAccount(setAccount), [backend]);

  return (
    <main aria-busy={account === undefined} className="popup">
      {account === null && <SignInCard onSignIn={backend.signIn} />}
      {account !== null && account !== undefined && (
        <CribPanel backend={backend} key={account.uid} uid={account.uid} />
      )}
    </main>
  );
};
