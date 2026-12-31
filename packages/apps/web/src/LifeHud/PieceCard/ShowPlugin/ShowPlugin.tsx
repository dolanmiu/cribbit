import { useId, useState } from "react";

import { Field, FieldLabel } from "@punktown/core/ui/components/field";
import { furnitureSpecs, roomToAsk, showViewTitle, viewTaskInHand } from "@punktown/crib";
import { isStation, type PlacedFurniture } from "@punktown/crib/ground";
import type { PluginPiece } from "@punktown/models";

import type { CribSnapshot } from "../../../crib/cribSnapshot";
import type { Asker } from "../pieceHooks";
import { ViewAsk } from "../ViewAsk/ViewAsk";

type ShowPluginProps = {
  readonly piece: PlacedFurniture & { readonly kind: PluginPiece };
  readonly crib: Pick<CribSnapshot, "critters" | "furniture" | "plugins" | "tasks">;
  readonly askers: readonly Asker[];
  /** Queues a task for a critter; it rejects when the crib turned the write down. */
  readonly onQueue: (critterId: string, title: string) => Promise<void>;
};

/** Something worth asking of the plugins used at each piece, to show the sort of thing that works. */
const suggestions: Readonly<Record<PluginPiece, string>> = {
  calendar: "Everyone's week, by whose it is",
  letterbox: "The family chat",
  "filing-cabinet": "Unpaid invoices, oldest first",
  "kanban-board": "Every card, by its list",
  whiteboard: "This month's sales, with a chart",
  bookshelf: "What's on loan, and when it's due",
  workbench: "Today's orders and what they come to",
};

/**
 * Asking for a view on a piece that shows none yet: which of the crib's
 * plugins it's from, and what of it to show. Only plugins critters can use
 * now are offered, starting from one that belongs at this piece.
 */
export const ShowPlugin = ({ piece, crib, askers, onQueue }: ShowPluginProps) => {
  const pluginId = useId();
  const usable = crib.plugins.filter(
    ({ piece: at }) => isStation(at) || crib.furniture.some(({ kind }) => kind === at),
  );
  const [chosen, setChosen] = useState<string | null>(null);
  const plugin =
    usable.find(({ id }) => id === chosen) ??
    usable.find(({ piece: at }) => at === piece.kind) ??
    usable.at(0);
  const task = viewTaskInHand(crib.tasks, piece.id);
  const maker = crib.critters.find(({ id }) => id === task?.critterId);
  const place = furnitureSpecs[piece.kind].name.toLowerCase();

  return (
    <section aria-label="Show a plugin here" className="hud-slip">
      <p className="hook-item__label">Show a plugin here</p>
      {task !== undefined ? (
        <p className="hook-item__in-hand">{`${maker?.name ?? "A critter"} is on it.`}</p>
      ) : plugin === undefined ? (
        <p className="hud-card__lede">
          {`Add a plugin in Options, such as Google Calendar, and a critter's agent can show what it holds on the ${place}.`}
        </p>
      ) : askers.length === 0 ? (
        <p className="hud-card__lede">
          {`Only a critter with an agent can show what ${plugin.name} holds: run punktown in a checkout to bring one.`}
        </p>
      ) : (
        <ViewAsk
          askers={askers}
          onAsk={(critterId, asked) => onQueue(critterId, showViewTitle(plugin.name, piece, asked))}
          placeholder={suggestions[plugin.piece]}
          room={roomToAsk(plugin.name, piece)}
        >
          <Field>
            <FieldLabel htmlFor={pluginId}>From</FieldLabel>
            <select
              className="view-ask__select"
              id={pluginId}
              onChange={({ target }) => setChosen(target.value)}
              value={plugin.id}
            >
              {usable.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </Field>
        </ViewAsk>
      )}
    </section>
  );
};
