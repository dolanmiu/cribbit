import { HudIcon } from "../HudIcon";

/** One over two, joined: a manager and its team. */
export const OrgChartIcon = () => {
  return (
    <HudIcon>
      <rect height="4.6" rx="1.2" width="6.4" x="8.8" y="3.6" />
      <rect height="4.6" rx="1.2" width="6.4" x="3.2" y="15.8" />
      <rect height="4.6" rx="1.2" width="6.4" x="14.4" y="15.8" />
      <path d="M12 8.2V12M6.4 15.8V12h11.2v3.8" />
    </HudIcon>
  );
};
