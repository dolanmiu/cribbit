import { type FormEvent, useId, useState } from "react";

import { Badge } from "@cribbit/core/ui/components/badge";
import { Button } from "@cribbit/core/ui/components/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@cribbit/core/ui/components/empty";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@cribbit/core/ui/components/field";
import { Input } from "@cribbit/core/ui/components/input";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@cribbit/core/ui/components/item";
import type { StoredPlugin } from "@cribbit/crib/firestore";

import type { PluginSignInsHere } from "../../../checkouts/thisComputer";
import { PluginIcon } from "../../HudIcon";
import { PluginSignIn } from "./PluginSignIn/PluginSignIn";

/** A remote MCP server as a player adds it, by its address and what to call it. */
export type NewServer = Pick<StoredPlugin, "name" | "url">;

type PluginsPanelProps = {
  /** The crib's servers, shared by everyone in it. */
  servers: readonly StoredPlugin[];
  onAdd: (server: NewServer) => Promise<void>;
  onRemove: (pluginId: string) => void;
  /** Signing this computer in to each plugin, in the desktop app; a browser has none. */
  signIns?: PluginSignInsHere | undefined;
};

/** Loopback hosts may skip HTTPS so a server running on the player's own machine works. */
const loopbackHosts = new Set(["localhost", "127.0.0.1", "[::1]"]);

type ReadResult = { server: NewServer } | { error: string };

// The same server listed twice would only give the agents duplicate tools, so
// its address is what makes it the same.
const readServer = (
  rawUrl: string,
  rawName: string,
  servers: readonly StoredPlugin[],
): ReadResult => {
  const address = rawUrl.trim();

  if (address === "") {
    return { error: "Enter the server's address." };
  }

  // People paste bare hosts such as "mcp.example.com/mcp", so assume HTTPS for them.
  const withScheme = address.includes("://") ? address : `https://${address}`;
  let url: URL;

  try {
    url = new URL(withScheme);
  } catch {
    return { error: "That doesn't look like a web address." };
  }

  const isLoopback = url.protocol === "http:" && loopbackHosts.has(url.hostname);

  if (url.protocol !== "https:" && !isLoopback) {
    return { error: "Use a secure address that starts with https://" };
  }

  // Connecting will sign in properly, so a password in the address would only leak.
  if (url.username !== "" || url.password !== "") {
    return { error: "Leave sign-in details out of the address. You'll sign in when you connect." };
  }

  if (servers.some((server) => server.url === url.href)) {
    return { error: "That server is already in your list." };
  }

  return { server: { name: rawName.trim() || url.hostname, url: url.href } };
};

/**
 * The manual way to give critters new tools: a player pastes a remote MCP
 * server's address, and it joins the crib's list, which every terminal hands
 * to its critter's agent with each task. The agent connects to the server
 * itself, so nothing here talks to it.
 */
export const PluginsPanel = ({ servers, onAdd, onRemove, signIns }: PluginsPanelProps) => {
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const urlId = useId();
  const nameId = useId();
  const hintId = useId();
  const errorId = useId();

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const result = readServer(String(data.get("url")), String(data.get("name")), servers);

    if ("error" in result) {
      setError(result.error);
      return;
    }

    setError(null);
    setSaving(true);
    onAdd(result.server)
      .then(() => form.reset())
      .catch(() => setError("That server didn't save. Try again."))
      .finally(() => setSaving(false));
  };

  return (
    <div className="options-panel">
      <header className="options-panel__header">
        <h3 className="options-panel__title">Plugins</h3>
        <p className="options-panel__lede">
          Add an MCP server by its address to give every critter's agent its tools.
        </p>
      </header>

      <form aria-label="Add a server" noValidate onSubmit={handleSubmit}>
        <FieldGroup className="options-panel__fields">
          <Field data-invalid={error === null ? undefined : true}>
            <FieldLabel htmlFor={urlId}>Server address</FieldLabel>
            <Input
              aria-describedby={error === null ? hintId : errorId}
              aria-invalid={error === null ? undefined : true}
              autoComplete="off"
              id={urlId}
              inputMode="url"
              name="url"
              placeholder="https://mcp.example.com/mcp"
              spellCheck={false}
            />
            {error === null ? (
              <FieldDescription id={hintId}>
                The service you're connecting to lists this in its setup guide.
              </FieldDescription>
            ) : (
              <FieldError id={errorId}>{error}</FieldError>
            )}
          </Field>
          <Field>
            <FieldLabel htmlFor={nameId}>Name (optional)</FieldLabel>
            <Input autoComplete="off" id={nameId} name="name" placeholder="Linear" />
          </Field>
          <Button className="options-panel__submit" disabled={saving} type="submit">
            Add server
          </Button>
        </FieldGroup>
      </form>

      {servers.length === 0 ? (
        <Empty className="options-panel__empty">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <PluginIcon />
            </EmptyMedia>
            <EmptyTitle>No servers yet</EmptyTitle>
            <EmptyDescription>
              Servers you add show up here, for everyone in your crib.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ItemGroup aria-label="Your servers" className="options-panel__list">
          {servers.map((server) => (
            <Item key={server.id} role="listitem" size="sm" variant="outline">
              <ItemContent className="min-w-0">
                <ItemTitle>{server.name}</ItemTitle>
                <ItemDescription className="truncate">{server.url}</ItemDescription>
              </ItemContent>
              <ItemActions className="flex-wrap justify-end">
                {signIns === undefined ? (
                  <Badge variant="outline">Given to agents</Badge>
                ) : (
                  <PluginSignIn plugin={server} signIns={signIns} />
                )}
                <Button
                  aria-label={`Remove ${server.name}`}
                  onClick={() => onRemove(server.id)}
                  size="sm"
                  variant="ghost"
                >
                  Remove
                </Button>
              </ItemActions>
            </Item>
          ))}
        </ItemGroup>
      )}

      {signIns === undefined ? (
        <p className="options-panel__note">
          Each critter's agent connects to these with its next task, if it can use remote servers.
          For one that needs you to sign in, such as Notion, run{" "}
          <code>cribbit plugins sign-in &lt;name&gt;</code> on each computer whose agents use it:
          the sign-in stays on that computer.
        </p>
      ) : (
        <p className="options-panel__note">
          Each critter's agent connects to these with its next task, if it can use remote servers.
          Sign in to one that needs it here, in your browser: the sign-in stays on this computer,
          for this app's agents and its terminals'.
        </p>
      )}
    </div>
  );
};
