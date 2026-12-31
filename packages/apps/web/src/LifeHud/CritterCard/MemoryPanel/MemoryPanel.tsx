import { useState } from "react";

import { Button } from "@punktown/core/ui/components/button";
import { memoryOf } from "@punktown/crib";

import { useSignedIn } from "../../../account/AccountContext";
import type { InhabitedCrib } from "../../../crib/cribSnapshot";
import type { Critter } from "../../../critters/critter";
import { whyNotDirect } from "../whyNotDirect";
import { MemoryForm } from "./MemoryForm/MemoryForm";

import "./memoryPanel.css";

type MemoryPanelProps = {
  readonly critter: Critter;
  readonly crib: InhabitedCrib;
  /** Has it remember this and nothing else; it rejects when the crib turned the write down. */
  readonly onWrite: (text: string) => Promise<void>;
};

const writtenAt = new Intl.DateTimeFormat(undefined, {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

/**
 * What a critter remembers between tasks, as its agent wrote it. Its agent
 * goes by this in every task, so anyone in the crib can read what it has
 * learned, and the person whose computer runs it can put right what it got
 * wrong, tell it something, or wipe it.
 */
export const MemoryPanel = ({ critter, crib, onWrite }: MemoryPanelProps) => {
  const { account } = useSignedIn();
  /** When what's being edited was written, or `null` while nobody is editing. */
  const [editing, setEditing] = useState<{ readonly fromMs: number | null } | null>(null);
  const { id, name } = critter;

  if ((crib.critters.find((each) => each.id === id)?.home ?? null) === null) {
    return (
      <div className="memory-panel">
        <p className="critter-card__lede">
          A sample critter, so it has no agent to remember anything
        </p>
      </div>
    );
  }

  const memory = memoryOf(crib, crib.memories, id, Date.now());
  const written = crib.memories.find(({ critterId }) => critterId === id) ?? null;
  const readOnly = whyNotDirect(critter, crib, written, account.uid, "tell it something");

  if (editing !== null && readOnly === null) {
    return (
      <div className="memory-panel">
        <MemoryForm
          changed={editing.fromMs !== (memory?.writtenAtMs ?? null)}
          critterName={name}
          onDone={() => setEditing(null)}
          onSave={onWrite}
          text={memory?.text ?? ""}
        />
      </div>
    );
  }

  return (
    <div className="memory-panel">
      <p className="critter-card__lede">
        {memory === null
          ? `${name} doesn't remember anything yet. Its agent keeps what it learns as each task ends.`
          : `${name}'s agent reads this as each task starts.`}
      </p>

      {memory !== null && (
        <div aria-label={`What ${name} remembers`} className="memory-panel__text" role="region">
          {memory.text}
        </div>
      )}

      <div className="memory-panel__foot">
        <p className="memory-panel__note">
          {readOnly ?? (memory !== null && `Written ${writtenAt.format(memory.writtenAtMs)}.`)}
        </p>
        {readOnly === null && (
          <Button
            className="memory-panel__edit"
            onClick={() => setEditing({ fromMs: memory?.writtenAtMs ?? null })}
            variant="outline"
          >
            {memory === null ? "Tell it something" : "Edit"}
          </Button>
        )}
      </div>
    </div>
  );
};
