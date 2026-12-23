import type { ReactNode } from "react";

import { Button } from "@cribbit/core/ui/components/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@cribbit/core/ui/components/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@cribbit/core/ui/components/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cribbit/core/ui/components/tooltip";
import type { CribHosting } from "@cribbit/models";

import { useCheckouts } from "../../checkouts/CheckoutsContext";
import type { CribSnapshot, OpenCrib } from "../../crib/cribSnapshot";
import {
  AccountIcon,
  AppearanceIcon,
  CloseIcon,
  ControlsIcon,
  CribIcon,
  ModelIcon,
  OptionsIcon,
  PeopleIcon,
  PluginIcon,
  PrivacyIcon,
} from "../HudIcon";
import { AccountPanel } from "./AccountPanel/AccountPanel";
import { ControlsPanel } from "./ControlsPanel/ControlsPanel";
import { CribPanel } from "./CribPanel/CribPanel";
import { PeoplePanel } from "./PeoplePanel/PeoplePanel";
import { PluginsPanel } from "./PluginsPanel/PluginsPanel";
import { UpcomingPanel } from "./UpcomingPanel/UpcomingPanel";

import "./optionsDialog.css";

type UpcomingTab = {
  value: string;
  label: string;
  icon: ReactNode;
  description: string;
};

/** The pages after Account, listed so the dialog shows where each setting will live. */
const upcomingTabs: readonly UpcomingTab[] = [
  {
    value: "models",
    label: "LLM Models",
    icon: <ModelIcon />,
    description: "Choose which models your critters think with, and bring your own keys.",
  },
  {
    value: "appearance",
    label: "Appearance",
    icon: <AppearanceIcon />,
    description: "Text size, motion and how the meadow looks.",
  },
  {
    value: "privacy",
    label: "Privacy",
    icon: <PrivacyIcon />,
    description: "See what Cribbit keeps and what it shares, and clear it when you like.",
  },
];

/**
 * The tray's options button and the dialog it opens. Its pages show the open
 * crib as it stands, so the Plugins page lists the servers everyone in the
 * crib shares, the Crib page where it runs, and the People page who is in it.
 */
type OptionsDialogProps = {
  readonly crib: CribSnapshot;
  readonly setHosting: (hosting: CribHosting) => Promise<void>;
  readonly setTaskLimit: OpenCrib["setTaskLimit"];
  readonly setMergeOnAccept: OpenCrib["setMergeOnAccept"];
  readonly addPlugin: OpenCrib["addPlugin"];
  readonly removePlugin: OpenCrib["removePlugin"];
};

export const OptionsDialog = ({
  crib,
  setHosting,
  setTaskLimit,
  setMergeOnAccept,
  addPlugin,
  removePlugin,
}: OptionsDialogProps) => {
  // Only the desktop app signs this computer in to plugins.
  const checkouts = useCheckouts();

  return (
    <Dialog>
      <Tooltip>
        <TooltipTrigger
          render={
            <DialogTrigger
              render={
                <Button
                  aria-label="Options"
                  className="life-hud__round-button"
                  size="icon-lg"
                  variant="outline"
                />
              }
            />
          }
        >
          <OptionsIcon />
        </TooltipTrigger>
        <TooltipContent>Options</TooltipContent>
      </Tooltip>

      <DialogContent className="options-dialog" showCloseButton={false}>
        <DialogHeader className="options-dialog__header">
          <DialogTitle className="options-dialog__title">Options</DialogTitle>
          <DialogClose
            render={
              <Button
                aria-label="Close options"
                className="options-dialog__close"
                size="icon"
                variant="ghost"
              />
            }
          >
            <CloseIcon />
          </DialogClose>
        </DialogHeader>

        <Tabs className="options-dialog__tabs" defaultValue="plugins" orientation="vertical">
          <TabsList className="options-dialog__rail">
            <TabsTrigger className="options-dialog__tab" value="plugins">
              <PluginIcon />
              <span className="options-dialog__tab-label">Plugins</span>
            </TabsTrigger>
            <TabsTrigger className="options-dialog__tab" value="crib">
              <CribIcon />
              <span className="options-dialog__tab-label">Crib</span>
            </TabsTrigger>
            <TabsTrigger className="options-dialog__tab" value="people">
              <PeopleIcon />
              <span className="options-dialog__tab-label">People</span>
            </TabsTrigger>
            <TabsTrigger className="options-dialog__tab" value="account">
              <AccountIcon />
              <span className="options-dialog__tab-label">Account</span>
            </TabsTrigger>
            <TabsTrigger className="options-dialog__tab" value="controls">
              <ControlsIcon />
              <span className="options-dialog__tab-label">Controls</span>
            </TabsTrigger>
            {upcomingTabs.map((tab) => (
              <TabsTrigger className="options-dialog__tab" key={tab.value} value={tab.value}>
                {tab.icon}
                <span className="options-dialog__tab-label">{tab.label}</span>
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent className="options-dialog__page" value="plugins">
            <PluginsPanel
              furniture={crib.furniture}
              onAdd={addPlugin}
              onRemove={removePlugin}
              servers={crib.plugins}
              signIns={checkouts?.plugins}
            />
          </TabsContent>
          <TabsContent className="options-dialog__page" value="crib">
            <CribPanel
              crib={crib}
              setHosting={setHosting}
              setMergeOnAccept={setMergeOnAccept}
              setTaskLimit={setTaskLimit}
            />
          </TabsContent>
          <TabsContent className="options-dialog__page" value="people">
            <PeoplePanel crib={crib} />
          </TabsContent>
          <TabsContent className="options-dialog__page" value="controls">
            <ControlsPanel />
          </TabsContent>
          <TabsContent className="options-dialog__page" value="account">
            <AccountPanel />
          </TabsContent>
          {upcomingTabs.map((tab) => (
            <TabsContent className="options-dialog__page" key={tab.value} value={tab.value}>
              <UpcomingPanel description={tab.description} icon={tab.icon} title={tab.label} />
            </TabsContent>
          ))}
        </Tabs>
      </DialogContent>
    </Dialog>
  );
};
