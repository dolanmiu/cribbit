import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@cribbit/core/ui/components/dialog";
import type { StoredBrief } from "@cribbit/crib";
import type { NewBrief } from "@cribbit/crib/firestore";

import { BriefForm } from "./BriefForm/BriefForm";

import "./briefDialog.css";

type BriefDialogProps = {
  readonly critterName: string;
  readonly brief: StoredBrief | null;
  /** Why this person can't change it, or `null` when they can. */
  readonly readOnly: string | null;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly onSave: (brief: NewBrief | null) => Promise<void>;
};

/**
 * Where someone says who a critter is: the system prompt its agent is given,
 * and what it works at. The form is made afresh each time the dialog opens,
 * so it starts from what's stored and an unsaved draft is dropped with it.
 */
export const BriefDialog = ({
  critterName,
  brief,
  readOnly,
  open,
  onOpenChange,
  onSave,
}: BriefDialogProps) => {
  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="brief-dialog">
        <DialogHeader>
          <DialogTitle className="brief-dialog__title">{`Who ${critterName} is`}</DialogTitle>
          <p className="brief-dialog__lede">
            {readOnly ??
              `${critterName}'s agent is told this with every task. Changes count from its next one.`}
          </p>
        </DialogHeader>
        <BriefForm
          brief={brief}
          critterName={critterName}
          onSave={(next) => onSave(next).then(() => onOpenChange(false))}
          readOnly={readOnly !== null}
        />
      </DialogContent>
    </Dialog>
  );
};
