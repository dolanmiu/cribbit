import { useId } from "react";

import { Button } from "@cribbit/core/ui/components/button";

import type { InhabitedCrib } from "../../crib/cribSnapshot";
import { useWallClock } from "../../useWallClock";
import { CloseIcon } from "../HudIcon";
import { finishedWhen } from "./finishedWhen";
import { KeepsakeItem } from "./KeepsakeItem/KeepsakeItem";

import "../hudCard.css";
import "./flowerCard.css";

type FlowerCardProps = {
  /** The finished task the flower blooms for. */
  taskId: string;
  crib: InhabitedCrib;
  onClose: () => void;
};

/**
 * A flower clicked in the garden, raised in the critter card's place: the
 * work it blooms for, who finished it and when, and what its agent left in
 * the world (a page, a file, a record), so the meadow links back to it.
 */
export const FlowerCard = ({ taskId, crib, onClose }: FlowerCardProps) => {
  const titleId = useId();
  const nowMs = useWallClock(null);
  const task = crib.tasks.find(({ id }) => id === taskId);
  const name = crib.critters.find(({ id }) => id === task?.critterId)?.name ?? "A critter";
  const keepsakes = crib.keepsakes.filter((keepsake) => keepsake.taskId === taskId);

  return (
    <section aria-labelledby={titleId} className="hud-card flower-card">
      <header className="hud-card__header">
        <h2 className="hud-card__title flower-card__title" id={titleId}>
          {task?.title ?? "Finished work"}
        </h2>
        <Button
          aria-label="Close the flower's card"
          className="hud-card__close"
          onClick={onClose}
          size="icon-xs"
          variant="ghost"
        >
          <CloseIcon />
        </Button>
      </header>
      <p className="hud-card__lede">
        {task === undefined
          ? name
          : `${name} finished it ${finishedWhen(task.updatedAtMs, nowMs)}.`}
      </p>

      {keepsakes.length === 0 ? (
        <p className="hud-card__lede">{`${name} left no keepsake for it.`}</p>
      ) : (
        <ul aria-label="Keepsakes" className="flower-card__keepsakes">
          {keepsakes.map((keepsake) => (
            <KeepsakeItem key={keepsake.id} keepsake={keepsake} />
          ))}
        </ul>
      )}
    </section>
  );
};
