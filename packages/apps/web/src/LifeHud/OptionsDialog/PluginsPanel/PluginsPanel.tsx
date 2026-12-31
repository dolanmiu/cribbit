import { type FormEvent, useId, useState } from "react";

import { Button } from "@punktown/core/ui/components/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@punktown/core/ui/components/empty";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@punktown/core/ui/components/field";
import { Input } from "@punktown/core/ui/components/input";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@punktown/core/ui/components/item";
import { furnitureSpecs, likelyPieceFor } from "@punktown/crib";
import type { StoredPlugin } from "@punktown/crib/firestore";
import { isStation } from "@punktown/crib/ground";
import { type FurnitureKind, type PluginPiece, pluginPieces } from "@punktown/models";

import type { PluginSignInsHere } from "../../../checkouts/thisComputer";
import { PluginIcon } from "../../HudIcon";
import { PluginSignIn } from "./PluginSignIn/PluginSignIn";

/** A remote MCP server as a player adds it: its address, what to call it, and where it's used. */
export type NewServer = Pick<StoredPlugin, "name" | "url" | "piece">;

type PluginsPanelProps = {
  /** The crib's servers, shared by everyone in it. */
  servers: readonly StoredPlugin[];
  /** What stands in the crib, since a server is only any use with its piece to use it at. */
  furniture: readonly { readonly kind: FurnitureKind }[];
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
  piece: PluginPiece,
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

  return { server: { name: rawName.trim() || url.hostname, url: url.href, piece } };
};

/** A piece as a sentence names it, such as "filing cabinet". */
const pieceName = (piece: PluginPiece): string => furnitureSpecs[piece].name.toLowerCase();

/**
 * The manual way to give critters new tools: a player pastes a remote MCP
 * server's address, and it joins the crib's list, which every computer
 * running critters passes on to their agents with each task. Its tools are
 * used at a piece of furniture, which each critter walks to first, so the
 * player says which. A guess from the server's name and address fills that in
 * until they do. Nothing here talks to the server.
 */
export const PluginsPanel = ({
  servers,
  furniture,
  onAdd,
  onRemove,
  signIns,
}: PluginsPanelProps) => {
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [named, setNamed] = useState({ name: "", url: "" });
  const [chosen, setChosen] = useState<PluginPiece | null>(null);
  const urlId = useId();
  const nameId = useId();
  const pieceId = useId();
  const pieceHintId = useId();
  const hintId = useId();
  const errorId = useId();

  const piece = chosen ?? likelyPieceFor(named);
  // The work yard has some pieces for everyone; the rest the household buys.
  const stands = (kind: PluginPiece): boolean =>
    isStation(kind) || furniture.some((standing) => standing.kind === kind);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const result = readServer(String(data.get("url")), String(data.get("name")), piece, servers);

    if ("error" in result) {
      setError(result.error);
      return;
    }

    setError(null);
    setSaving(true);
    onAdd(result.server)
      .then(() => {
        form.reset();
        setNamed({ name: "", url: "" });
        setChosen(null);
      })
      .catch(() => setError("That server didn't save. Try again."))
      .finally(() => setSaving(false));
  };

  return (
    <div className="options-panel">
      <header className="options-panel__header">
        <h3 className="options-panel__title">Plugins</h3>
        <p className="options-panel__lede">
          Add an MCP server by its address, and critters can use its tools. Each walks to the
          server's piece of furniture to use one.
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
              onChange={({ target }) => setNamed({ ...named, url: target.value })}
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
            <Input
              autoComplete="off"
              id={nameId}
              name="name"
              onChange={({ target }) => setNamed({ ...named, name: target.value })}
              placeholder="Google Calendar"
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={pieceId}>Used at</FieldLabel>
            <select
              aria-describedby={pieceHintId}
              className="options-panel__select"
              id={pieceId}
              onChange={({ target }) =>
                setChosen(pluginPieces.find((each) => each === target.value) ?? null)
              }
              value={piece}
            >
              {pluginPieces.map((each) => (
                <option key={each} value={each}>
                  {furnitureSpecs[each].name}: {furnitureSpecs[each].tools}
                </option>
              ))}
            </select>
            <FieldDescription id={pieceHintId}>
              {stands(piece)
                ? "Critters walk here before they use each of its tools."
                : `Your town has no ${pieceName(piece)} yet. Critters can use this once you buy one in Buy mode.`}
            </FieldDescription>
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
              Servers you add show up here, for everyone in your town.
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
                <ItemDescription>
                  {stands(server.piece)
                    ? `Used at the ${pieceName(server.piece)}`
                    : `Needs a ${pieceName(server.piece)}: buy one in Buy mode`}
                </ItemDescription>
              </ItemContent>
              <ItemActions className="flex-wrap justify-end">
                {signIns !== undefined && <PluginSignIn plugin={server} signIns={signIns} />}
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
          Critters can use a server you add from their next task. For one that needs you to sign in,
          such as Notion, run <code>punktown plugins sign-in &lt;name&gt;</code> on each computer
          whose critters use it: the sign-in stays on that computer.
        </p>
      ) : (
        <p className="options-panel__note">
          Critters can use a server you add from their next task. Sign in to one that needs it here,
          in your browser: the sign-in stays on this computer, for this app's critters and its
          terminals'.
        </p>
      )}
    </div>
  );
};
