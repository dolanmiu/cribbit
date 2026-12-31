import { Button } from "@punktown/core/ui/components/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@punktown/core/ui/components/dialog";

import type { CritterHires, InhabitedCrib } from "../../crib/cribSnapshot";
import type { Household } from "../../critters/critter";
import { CloseIcon } from "../HudIcon";
import { ChartWeb } from "./ChartWeb/ChartWeb";
import { CritterTeam } from "./CritterTeam/CritterTeam";

import "./orgChart.css";

type OrgChartProps = {
  readonly crib: InhabitedCrib;
  readonly household: Household;
  readonly hires: CritterHires;
  /** The critter picked in the tray, which is the one picked in the chart. */
  readonly chosen: string;
  readonly onChoose: (critterId: string) => void;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
};

/**
 * Who works for whom, over the whole household. A critter with a team can be
 * given something big and share it out, so this is where someone sees who to
 * talk to about what, and puts a team together. Picking a critter here picks
 * it in the tray too, so closing the chart leaves its card up to give it work.
 */
export const OrgChart = ({
  crib,
  household,
  hires,
  chosen,
  onChoose,
  open,
  onOpenChange,
}: OrgChartProps) => {
  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="org-chart" showCloseButton={false}>
        <header className="hud-head">
          <div>
            <DialogTitle className="hud-head__name">Who works for whom</DialogTitle>
            <DialogDescription className="hud-head__note">
              Give a manager something big, and it shares it out among its team.
            </DialogDescription>
          </div>
          <DialogClose
            render={
              <Button
                aria-label="Close who works for whom"
                className="hud-head__close"
                size="icon-sm"
                variant="ghost"
              />
            }
          >
            <CloseIcon />
          </DialogClose>
        </header>
        <div className="org-chart__body">
          <ChartWeb
            chosen={chosen}
            hires={crib.hires}
            household={household}
            onChoose={onChoose}
            tasks={crib.tasks}
          />
          <CritterTeam crib={crib} critterId={chosen} hires={hires} />
        </div>
      </DialogContent>
    </Dialog>
  );
};
