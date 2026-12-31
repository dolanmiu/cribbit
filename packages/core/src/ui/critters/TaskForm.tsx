import { type FormEvent, useId, useState } from "react";

import { Button } from "@punktown/core/ui/components/button";
import { Input } from "@punktown/core/ui/components/input";
import { limits } from "@punktown/models";

import "./taskForm.css";

/** An agent a task may ask for by name. */
export type OfferedAgent = { readonly id: string; readonly label: string };

/** What a task asks of its critter beyond its words. */
export type TaskAsks = {
  /** The agent it asks for by name, or `null` to leave it to the critter's own. */
  readonly agent: string | null;
  /** Whether it's a question to look into, which its agent answers changing nothing. */
  readonly scout: boolean;
  /** Whether its work is pushed and opened as a pull request once it's done. */
  readonly pullRequest: boolean;
};

type TaskFormProps = {
  critterName: string;
  /** Queues the task as it asks; it rejects when the crib turned the write down. */
  onQueue: (title: string, asks: TaskAsks) => Promise<void>;
  /**
   * The agents a task may ask for instead of the critter's own, since some
   * work suits a cheaper or faster agent and some a stronger one. Left out,
   * every task is left to the critter's own.
   */
  agents?: readonly OfferedAgent[];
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
 *
 * The agent chosen stays chosen, and in sight, for the next task, so a run of
 * small tasks can go to the same cheaper agent, and so does asking for pull
 * requests, which is how someone wants work handed to them. A question to
 * look into is one task's, so that choice goes once the task is queued, and
 * while it's chosen there's nothing to open a pull request for.
 */
export const TaskForm = ({ critterName, onQueue, agents = [], onTell }: TaskFormProps) => {
  const [title, setTitle] = useState("");
  const [agent, setAgent] = useState<string | null>(null);
  const [scout, setScout] = useState(false);
  const [pullRequest, setPullRequest] = useState(false);
  const [note, setNote] = useState<Note | null>(null);
  const agentField = useId();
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
        onQueue(task, { agent, scout, pullRequest: pullRequest && !scout }).then(() => {
          setScout(false);
          return { tone: "queued", text: `Added to ${critterName}'s queue.` };
        }),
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
      <div className="task-form__options">
        {agents.length === 0 ? null : (
          <span className="task-form__agent">
            <label htmlFor={agentField}>Agent</label>
            <select
              id={agentField}
              onChange={(event) => setAgent(event.target.value === "" ? null : event.target.value)}
              value={agent ?? ""}
            >
              <option value="">{`${critterName}'s own`}</option>
              {agents.map(({ id, label }) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </span>
        )}
        <label className="task-form__scout">
          <input
            checked={scout}
            onChange={(event) => setScout(event.target.checked)}
            type="checkbox"
          />
          Just look into it, changing nothing
        </label>
        <label className="task-form__scout">
          <input
            checked={pullRequest && !scout}
            disabled={scout}
            onChange={(event) => setPullRequest(event.target.checked)}
            type="checkbox"
          />
          Open a pull request when it's done
        </label>
      </div>
      <p aria-live="polite" className="task-form__note" data-tone={note?.tone}>
        {note?.text}
      </p>
    </form>
  );
};
