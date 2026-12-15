import { type FormEvent, useState } from "react";

import { Button } from "@cribbit/core/ui/components/button";
import { Input } from "@cribbit/core/ui/components/input";
import { limits } from "@cribbit/models";

import "./taskForm.css";

type TaskFormProps = {
  critterName: string;
  /** Queues the task; it rejects when the crib turned the write down. */
  onQueue: (title: string) => Promise<void>;
  /**
   * Tells the critter's agent what's typed as it works, instead of queueing
   * it; says whether the message was left for it. Given only while the
   * critter has work in hand.
   */
  onTell?: (text: string) => Promise<boolean>;
};

type Note = { readonly tone: "queued" | "failed"; readonly text: string };

/**
 * Gives the critter a task in a line. The field empties as soon as it is sent,
 * since the task shows in the list straight away, and gets the words back if
 * the crib turns the write down, so nothing typed is lost.
 *
 * While the critter is at work, the same line can go to its agent now
 * instead, to change the course of the work in hand rather than wait its turn.
 */
export const TaskForm = ({ critterName, onQueue, onTell }: TaskFormProps) => {
  const [title, setTitle] = useState("");
  const [note, setNote] = useState<Note | null>(null);
  const task = title.trim();

  // The field empties at once, and gets the words back if they didn't land.
  const send = (sending: Promise<Note | null>, failed: string) => {
    setTitle("");
    setNote(null);
    sending
      .catch((): null => null)
      .then((sent) => {
        if (sent === null) {
          setTitle((typed) => (typed === "" ? task : typed));
        }

        setNote(sent ?? { tone: "failed", text: failed });
      });
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (task !== "") {
      send(
        onQueue(task).then(() => ({ tone: "queued", text: `Added to ${critterName}'s queue.` })),
        "That task didn't save. Try again.",
      );
    }
  };

  const tell = (tellAgent: (text: string) => Promise<boolean>) =>
    send(
      tellAgent(task).then((left) =>
        left ? { tone: "queued", text: `Told ${critterName}'s agent.` } : null,
      ),
      "It's still hearing your last message, or the work just ended.",
    );

  return (
    <form aria-label={`Give ${critterName} a task`} className="task-form" onSubmit={handleSubmit}>
      <div className="task-form__row">
        <Input
          aria-label={`New task for ${critterName}`}
          autoComplete="off"
          className="task-form__input"
          maxLength={limits.title}
          onChange={(event) => {
            setTitle(event.target.value);
            setNote(null);
          }}
          placeholder={`Give ${critterName} a task…`}
          value={title}
        />
        <Button className="task-form__queue" disabled={task === ""} type="submit">
          Queue
        </Button>
        {onTell === undefined ? null : (
          <Button
            className="task-form__queue"
            disabled={task === ""}
            onClick={() => tell(onTell)}
            type="button"
            variant="outline"
          >
            Tell now
          </Button>
        )}
      </div>
      <p aria-live="polite" className="task-form__note" data-tone={note?.tone}>
        {note?.text}
      </p>
    </form>
  );
};
