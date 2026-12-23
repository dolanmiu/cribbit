import { useState } from "react";

import { Button } from "@cribbit/core/ui/components/button";
import { isDescribed, isLive, mayBrief, type StoredBrief } from "@cribbit/crib";
import type { NewBrief } from "@cribbit/crib/firestore";

import { useSignedIn } from "../../../account/AccountContext";
import type { InhabitedCrib } from "../../../crib/cribSnapshot";
import type { Critter } from "../../../critters/critter";
import { BriefDialog } from "./BriefDialog/BriefDialog";

import "./briefLine.css";

type BriefLineProps = {
  readonly critter: Critter;
  readonly crib: InhabitedCrib;
  readonly onBrief: (critterId: string, brief: NewBrief) => Promise<void>;
};

/** Why someone can't change who a critter is, or `null` when they can. */
const whyNot = (
  { id, name }: Critter,
  crib: InhabitedCrib,
  brief: StoredBrief | null,
  uid: string,
): string | null => {
  const nowMs = Date.now();

  if (mayBrief(crib, id, brief, uid, nowMs)) {
    return null;
  }

  const held = crib.critters.find((each) => each.id === id)?.runner;
  const runner = crib.runners.find((each) => each.id === held && isLive(each, nowMs));

  if (runner !== undefined) {
    return `${name} runs on ${runner.displayName}'s computer, so only they can change this.`;
  }

  return brief === null
    ? `${name} isn't running. Start its terminal or the desktop app to say who it is.`
    : `${name} isn't running, so only whoever wrote this can change it.`;
};

/**
 * Who a critter is, in a line at the top of its card, and the way to say so:
 * a dialog with the prompt its agent is given and where it works. Everyone in
 * the crib can read it, and the person whose computer runs the critter writes
 * it. A sample critter has no agent to tell, so it has no line.
 */
export const BriefLine = ({ critter, crib, onBrief }: BriefLineProps) => {
  const { account } = useSignedIn();
  const [open, setOpen] = useState(false);
  const { id, name } = critter;

  if ((crib.critters.find((each) => each.id === id)?.home ?? null) === null) {
    return null;
  }

  const brief = crib.briefs.find(({ critterId }) => critterId === id) ?? null;
  const readOnly = whyNot(critter, crib, brief, account.uid);

  return (
    <div className="brief-line">
      <p className="brief-line__words">
        {isDescribed(brief) ? brief.prompt : `Nobody has said who ${name} is yet.`}
      </p>
      <Button
        aria-label={readOnly === null ? `Say who ${name} is` : `Read who ${name} is`}
        className="brief-line__open"
        onClick={() => setOpen(true)}
        variant="outline"
      >
        {readOnly !== null ? "Read" : isDescribed(brief) ? "Edit" : "Describe"}
      </Button>
      <BriefDialog
        brief={isDescribed(brief) ? brief : null}
        critterName={name}
        onOpenChange={setOpen}
        onSave={(next) => onBrief(id, next)}
        open={open}
        readOnly={readOnly}
      />
    </div>
  );
};
