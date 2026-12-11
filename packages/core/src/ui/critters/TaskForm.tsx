import { type FormEvent, useState } from "react";

import { Button } from "@cribbit/core/ui/components/button";
import { Input } from "@cribbit/core/ui/components/input";
import { limits } from "@cribbit/models";

import "./taskForm.css";

type TaskFormProps = {
  critterName: string;
  /** Queues the task; it rejects when the crib turned the write down. */
  onQueue: (title: string) => Promise<void>;
};

type Note = { readonly tone: "queued" | "failed"; readonly text: string };

/**
 * Gives the critter a task in a line. The field empties as soon as it is sent,
 * since the task shows in the list straight away, and gets the words back if
 * the crib turns the write down, so nothing typed is lost.
 */
export const TaskForm = ({ critterName, onQueue }: TaskFormProps) => {
  const [title, setTitle] = useState("");
  const [note, setNote] = useState<Note | null>(null);
  const task = title.trim();

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (task === "") {
      return;
    }

    setTitle("");
    setNote(null);
    onQueue(task).then(
      () => setNote({ tone: "queued", text: `Added to ${critterName}'s queue.` }),
      () => {
        setTitle((typed) => (typed === "" ? task : typed));
        setNote({ tone: "failed", text: "That task didn't save. Try again." });
      },
    );
  };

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
      </div>
      <p aria-live="polite" className="task-form__note" data-tone={note?.tone}>
        {note?.text}
      </p>
    </form>
  );
};
