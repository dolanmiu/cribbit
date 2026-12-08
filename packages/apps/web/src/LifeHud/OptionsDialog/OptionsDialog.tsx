import { type ReactNode, useState } from "react";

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

import type { CribSnapshot } from "../../crib/cribSnapshot";
import {
  AccountIcon,
  AppearanceIcon,
  CloseIcon,
  CribIcon,
  ModelIcon,
  OptionsIcon,
  PluginIcon,
  PrivacyIcon,
} from "../HudIcon";
import { AccountPanel } from "./AccountPanel/AccountPanel";
import { CribPanel } from "./CribPanel/CribPanel";
import { type McpServer, PluginsPanel } from "./PluginsPanel/PluginsPanel";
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
 * The tray's options button and the dialog it opens. It owns the server list
 * so plugins survive switching tabs and closing the dialog, since the dialog
 * unmounts its pages whenever they are hidden. The Crib page shows the open
 * crib as it stands.
 */
type OptionsDialogProps = {
  readonly crib: CribSnapshot;
  readonly setHosting: (hosting: CribHosting) => Promise<void>;
};

export const OptionsDialog = ({ crib, setHosting }: OptionsDialogProps) => {
  const [servers, setServers] = useState<readonly McpServer[]>([]);

  const addServer = (server: McpServer) => {
    setServers((current) => [...current, server]);
  };

  const removeServer = (url: string) => {
    setServers((current) => current.filter((server) => server.url !== url));
  };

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
            <TabsTrigger className="options-dialog__tab" value="account">
              <AccountIcon />
              <span className="options-dialog__tab-label">Account</span>
            </TabsTrigger>
            {upcomingTabs.map((tab) => (
              <TabsTrigger className="options-dialog__tab" key={tab.value} value={tab.value}>
                {tab.icon}
                <span className="options-dialog__tab-label">{tab.label}</span>
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent className="options-dialog__page" value="plugins">
            <PluginsPanel onAdd={addServer} onRemove={removeServer} servers={servers} />
          </TabsContent>
          <TabsContent className="options-dialog__page" value="crib">
            <CribPanel crib={crib} setHosting={setHosting} />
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
