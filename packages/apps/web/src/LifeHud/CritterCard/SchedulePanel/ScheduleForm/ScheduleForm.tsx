import { type FormEvent, useState } from "react";

import { Button } from "@punktown/core/ui/components/button";
import { Input } from "@punktown/core/ui/components/input";
import { scheduleSettings } from "@punktown/models";

import "./scheduleForm.css";

type ScheduleFormProps = {
  readonly critterName: string;
  /** Whether it has no shifts yet, when the line shows what one might say. */
  readonly isEmpty: boolean;
  /** Says what the schedule should be; it rejects when the crib turned the write down. */
  readonly onAsk: (text: string) => Promise<void>;
};

/**
 * Says when a critter should work, in a line and in anyone's own words. As
 * with giving it a task, the field empties as soon as it's sent and gets the
 * words back if they didn't land, so nothing typed is lost.
 */
export const ScheduleForm = ({ critterName, isEmpty, onAsk }: ScheduleFormProps) => {
  const [text, setText] = useState("");
  const [failed, setFailed] = useState(false);
  const asked = text.trim();

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (asked !== "") {
      setText("");
      setFailed(false);
      onAsk(asked).catch(() => {
        setText((typed) => (typed === "" ? asked : typed));
        setFailed(true);
      });
    }
  };

  return (
    <form
      aria-label={`Set ${critterName}'s schedule`}
      className="schedule-form"
      onSubmit={handleSubmit}
    >
      <div className="schedule-form__row">
        <Input
          aria-label={`When ${critterName} should work, and what at`}
          autoComplete="off"
          className="schedule-form__input"
          maxLength={scheduleSettings.askLength}
          onChange={(event) => {
            setText(event.target.value);
            setFailed(false);
          }}
          placeholder={
            isEmpty ? "Weekdays at 8, tell me what's on today" : "Add to it, or change it…"
          }
          value={text}
        />
        <Button className="schedule-form__set" disabled={asked === ""} type="submit">
          Set
        </Button>
      </div>
      <p aria-live="polite" className="schedule-form__note" data-failed={failed}>
        {failed
          ? "That didn't save. Try again."
          : "Each start uses its agent's tokens, as any task does."}
      </p>
    </form>
  );
};
