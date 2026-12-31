import type { ReactNode } from "react";

import { Badge } from "@punktown/core/ui/components/badge";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@punktown/core/ui/components/empty";

type UpcomingPanelProps = {
  icon: ReactNode;
  title: string;
  description: string;
};

/**
 * Stands in for an options page that isn't built yet. It says what will live
 * there and that it isn't ready, the same way the tray's unready modes do.
 */
export const UpcomingPanel = ({ icon, title, description }: UpcomingPanelProps) => {
  return (
    <Empty className="options-panel__empty">
      <EmptyHeader>
        <EmptyMedia variant="icon">{icon}</EmptyMedia>
        <EmptyTitle>
          <h3 className="options-panel__title">{title}</h3>
        </EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Badge variant="outline">Not ready yet</Badge>
      </EmptyContent>
    </Empty>
  );
};
