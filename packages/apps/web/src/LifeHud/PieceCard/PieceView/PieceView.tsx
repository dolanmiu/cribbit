import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";

import { Button } from "@punktown/core/ui/components/button";
import type { FetchOlder } from "@punktown/core/ui/views/ChatBlock/ChatBlock";
import { ViewBlocks } from "@punktown/core/ui/views/ViewBlocks";
import { ViewFrame } from "@punktown/core/ui/views/ViewFrame/ViewFrame";
import {
  mendViewTitle,
  rebuildViewTitle,
  roomToAsk,
  type StoredView,
  type StoredViewReading,
} from "@punktown/crib";
import type { PlacedFurniture } from "@punktown/crib/ground";
import { blocksFrom, chatPageFrom, specFrom } from "@punktown/crib/views";

import type { CribSnapshot, PieceViews } from "../../../crib/cribSnapshot";
import { useWallClock } from "../../../useWallClock";
import type { Asker } from "../pieceHooks";
import { ViewAsk } from "../ViewAsk/ViewAsk";
import { nameOf, viewStanding } from "./viewStanding";

import "./pieceView.css";

export type PieceViewProps = {
  readonly view: StoredView;
  readonly piece: PlacedFurniture;
  readonly crib: Pick<CribSnapshot, "critters" | "tasks">;
  readonly views: PieceViews;
  readonly askers: readonly Asker[];
  /** Queues a task for a critter; it rejects when the crib turned the write down. */
  readonly onQueue: (critterId: string, title: string) => Promise<void>;
  readonly onClose: () => void;
  /** The card's own heading, for a view this build of PunkTown can't draw. */
  readonly heading: ReactNode;
};

/** How often the time moves on, for freshness and departures to count by. */
const tickMs = 10_000;

const listed = new Intl.ListFormat("en-GB", { type: "conjunction" });

const messageOf = (error: unknown): string => {
  return error instanceof Error ? error.message : String(error);
};

/**
 * What a piece shows from a service: the view its critter built, drawn from
 * its last reading, which is followed only while the card is open. Anyone in
 * the crib may have it read again, built again or taken down. The first is
 * done by the critter's computer without an agent, and building it again is a
 * task like any other.
 */
export const PieceView = ({
  view,
  piece,
  crib,
  views,
  askers,
  onQueue,
  onClose,
  heading,
}: PieceViewProps) => {
  const [reading, setReading] = useState<StoredViewReading | null>(null);
  const [isAsking, setIsAsking] = useState(false);
  const [doing, setDoing] = useState<"changing" | "takingDown" | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const now = useWallClock(tickMs);
  const spec = useMemo(() => specFrom(view.recipe), [view.recipe]);
  const blocks = useMemo(
    () => (reading === null ? [] : blocksFrom(reading.blocks)),
    [reading?.blocks],
  );
  const fetchOlder = useCallback<FetchOlder>(
    async (older) => {
      const chat = chatPageFrom((await views.ask(view, older)) ?? "");

      if (chat === null) {
        throw new Error("That page of the chat couldn't be read.");
      }

      return chat;
    },
    [views, view],
  );

  useEffect(() => views.follow(view.furnitureId, setReading), [views, view.furnitureId]);

  if (spec === null || blocks === null) {
    return (
      <>
        {heading}
        <p className="hud-card__lede">
          This view was built with a newer version of PunkTown. Reload the page to see it.
        </p>
      </>
    );
  }

  const builder = nameOf(view.critterId, crib.critters);
  // Its own critter knows the view, and another can do it if that one has gone.
  const doer = askers.find(({ id }) => id === view.critterId) ?? askers.at(0);
  const ask = (title: string): void => {
    setNote(null);

    if (doer === undefined) {
      setNote(
        "Only a critter with an agent can build it: run punktown in a checkout to bring one.",
      );
    } else {
      onQueue(doer.id, title).catch(() => setNote("That didn't save. Try again."));
    }
  };
  const refresh = (): void => {
    setNote(null);
    setIsAsking(true);
    views
      .ask(view, null)
      .catch((error: unknown) => setNote(messageOf(error)))
      .finally(() => setIsAsking(false));
  };

  return (
    <>
      <ViewFrame
        builder={doer?.name ?? builder}
        everyMinutes={spec.everyMinutes}
        from={listed.format(new Set(Object.values(spec.sources).map(({ plugin }) => plugin)))}
        now={new Date(now)}
        onClose={onClose}
        onFix={() => ask(mendViewTitle(piece))}
        onRebuild={() => ask(rebuildViewTitle(piece, view.asked))}
        onRefresh={refresh}
        readAt={new Date(reading?.readAtMs ?? view.builtAtMs)}
        state={viewStanding(view, reading, crib, isAsking)}
        title={spec.title}
      >
        <ViewBlocks fetchOlder={fetchOlder} now={new Date(now)} readings={blocks} spec={spec} />
      </ViewFrame>

      {/* What went wrong with the reading is said above it already. */}
      <p aria-live="polite" className="piece-view__note">
        {note === reading?.problem ? null : note}
      </p>

      <div className="piece-view__asked">
        <p className="hud-card__lede">{`${builder} built this to show: ${view.asked}`}</p>
        {doing === "changing" ? (
          <ViewAsk
            askers={askers}
            asked={view.asked}
            onAsk={async (critterId, asked) => {
              await onQueue(critterId, rebuildViewTitle(piece, asked));
              setDoing(null);
            }}
            room={roomToAsk("", piece)}
          />
        ) : doing === "takingDown" ? (
          <div className="piece-view__acts">
            <p className="hud-card__lede">Take it down for everyone in the crib?</p>
            <Button
              onClick={() => {
                views.takeDown(view).catch(() => setNote("That didn't save. Try again."));
              }}
              size="sm"
            >
              Take it down
            </Button>
            <Button onClick={() => setDoing(null)} size="sm" variant="outline">
              Keep it
            </Button>
          </div>
        ) : (
          <div className="piece-view__acts">
            {askers.length > 0 && (
              <Button onClick={() => setDoing("changing")} size="sm" variant="outline">
                Change what it shows
              </Button>
            )}
            <Button onClick={() => setDoing("takingDown")} size="sm" variant="outline">
              Take it down
            </Button>
          </div>
        )}
      </div>
    </>
  );
};
