import { useState } from "react";

import {
  canNotify,
  notifiesWhenAway,
  setNotifiesWhenAway,
} from "../../../../notifications/notifyWhenAway";

/** What the setting says beneath it when it can't do what was asked. */
const notes = {
  unsupported: "This browser can't show notifications.",
  refused: "Notifications are turned off for PunkTown in your browser's settings.",
} as const;

/**
 * Lets someone be told, on this device, when a critter of the open crib needs
 * them or finishes work to look over, while the meadow is out of sight: a tab
 * behind others, or the desktop app behind another app. It's theirs to turn
 * on, since the browser asks first, and each device asks for itself.
 */
export const NotifySetting = () => {
  const [on, setOn] = useState(notifiesWhenAway);
  const [note, setNote] = useState<string | null>(canNotify() ? null : notes.unsupported);

  const choose = async (wanted: boolean): Promise<void> => {
    const now = await setNotifiesWhenAway(wanted);

    setOn(now);
    setNote(wanted && !now ? notes.refused : null);
  };

  return (
    <div className="account-panel__notify">
      <label className="account-panel__notify-choice">
        <input
          checked={on}
          disabled={!canNotify()}
          onChange={(event) => void choose(event.target.checked)}
          type="checkbox"
        />
        Tell me when a critter needs me, while PunkTown is in the background
      </label>
      <p aria-live="polite" className="options-panel__note">
        {note}
      </p>
    </div>
  );
};
