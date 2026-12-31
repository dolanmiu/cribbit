import type { ReactNode } from "react";

import { Button } from "@punktown/core/ui/components/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@punktown/core/ui/components/tooltip";

type ToolButtonProps = {
  readonly label: string;
  readonly onClick: () => void;
  /** Its glyph. */
  readonly children: ReactNode;
};

/**
 * A glyph button in the tray: the camera's, a shop's, the org chart's. A glyph
 * says little on its own, so each is named by a tooltip as well as to a
 * screen reader, and all of them the same way.
 */
export const ToolButton = ({ label, onClick, children }: ToolButtonProps) => {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            aria-label={label}
            className="life-hud__tool"
            onClick={onClick}
            size="icon-lg"
            variant="outline"
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
};
