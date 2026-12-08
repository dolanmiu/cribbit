import { Button } from "@cribbit/core/ui/components/button";

import { useSignedIn } from "../../../account/AccountContext";
import { AccountIcon } from "../../HudIcon";

/** Who is signed in, and the way out. */
export const AccountPanel = () => {
  const { account, signOut } = useSignedIn();

  return (
    <div className="options-panel">
      <header className="options-panel__header">
        <h3 className="options-panel__title">Account</h3>
        <p className="options-panel__lede">You're signed in with Google.</p>
      </header>

      <div className="account-panel__who">
        <span aria-hidden className="account-panel__photo">
          {account.photoUrl === null ? (
            <AccountIcon />
          ) : (
            <img alt="" referrerPolicy="no-referrer" src={account.photoUrl} />
          )}
        </span>
        <span className="account-panel__name">{account.displayName}</span>
        <Button className="account-panel__sign-out" onClick={signOut} variant="outline">
          Sign out
        </Button>
      </div>
    </div>
  );
};
