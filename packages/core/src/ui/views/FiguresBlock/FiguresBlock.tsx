import { TrendingDown, TrendingUp } from "lucide-react";
import type { CSSProperties } from "react";

import type { BlockData } from "@punktown/crib/views";

import { written } from "../words";

import "./figuresBlock.css";

type Figure = BlockData<"figures">["figures"][number];

const Change = ({ change, against, better }: Figure) => {
  if (change === undefined) {
    return null;
  }

  const isUp = change > 0;
  const Icon = isUp ? TrendingUp : TrendingDown;
  const state = change === 0 ? undefined : isUp === (better === "up") ? "good" : "bad";

  return (
    <p className="view-figures__change">
      <span data-state={state}>
        {change !== 0 && <Icon aria-hidden size={14} />}
        {isUp && "+"}
        {written(change, "percent")}
      </span>
      {against && ` on ${against}`}
    </p>
  );
};

/** A few headline numbers, each with how far it has moved and against what. */
export const FiguresBlock = ({
  data,
  currency,
}: {
  data: BlockData<"figures">;
  currency?: string;
}) => {
  return (
    <dl
      className="view-figures"
      style={{ "--count": Math.min(4, data.figures.length) } as CSSProperties}
    >
      {data.figures.map((figure) => (
        <div key={figure.label}>
          <dt>{figure.label}</dt>
          <dd>
            <b>{written(figure.value, figure.format, currency)}</b>
            <Change {...figure} />
          </dd>
        </div>
      ))}
    </dl>
  );
};
