import { useId } from "react";

import type { BeyondTasks } from "../../../../../checkouts/rememberedCheckouts";

type BeyondTasksSettingProps = {
  readonly beyond: BeyondTasks;
  readonly onChange: (beyond: BeyondTasks) => void;
};

/**
 * Whether this computer's checkouts' agents spend turns beyond their tasks:
 * chatting on the bench and looking hooks up again. Each is an agent's turn
 * that costs tokens, so someone keeping that spend down can turn them off,
 * as a terminal's `--no-chats` and `--no-refresh` do.
 */
export const BeyondTasksSetting = ({ beyond, onChange }: BeyondTasksSettingProps) => {
  const labelId = useId();

  return (
    <div aria-labelledby={labelId} className="here-checkouts__agent" role="group">
      <span className="here-checkouts__label" id={labelId}>
        Beyond their tasks
      </span>
      <label className="here-checkouts__choice">
        <input
          checked={beyond.chats}
          onChange={(event) => onChange({ ...beyond, chats: event.target.checked })}
          type="checkbox"
        />
        Chat on the bench on their breaks
      </label>
      <label className="here-checkouts__choice">
        <input
          checked={beyond.refresh}
          onChange={(event) => onChange({ ...beyond, refresh: event.target.checked })}
          type="checkbox"
        />
        Look hooks, boards and notes up again when they come due
      </label>
      <p className="options-panel__note">
        Each is an agent's turn, which costs tokens. With chats off, a critter ends a chat it's in
        rather than answer.
      </p>
    </div>
  );
};
