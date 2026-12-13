import type { CSSProperties } from "react";

import type { TankLook } from "../../../../FurnitureModel/TankPieces/tankLook";
import { marksAt, scatter } from "../tankViews";

type TerrariumKind = "moss-jar" | "terrarium" | "vivarium";

type TerrariumViewProps = {
  readonly kind: TerrariumKind;
  readonly look: TankLook;
};

/** Each terrarium's glass, as a path, and the ground inside it, across. */
const shapes: Readonly<
  Record<TerrariumKind, { readonly glass: string; readonly from: number; readonly to: number }>
> = {
  "moss-jar": {
    glass: "M84 30 h72 v72 a12 12 0 0 1 -12 12 h-48 a12 12 0 0 1 -12 -12 z",
    from: 84,
    to: 156,
  },
  terrarium: { glass: "M20 44 L120 12 L220 44 V112 H20 Z", from: 20, to: 220 },
  vivarium: { glass: "M12 22 H228 V112 H12 Z", from: 12, to: 228 },
};

/**
 * A fern of five fronds rooted at `x`, `tall`. It droops by a CSS transform,
 * which would replace an SVG one, so it stands in a group that places it.
 */
const Fern = ({ x, tall }: { readonly x: number; readonly tall: number }) => (
  <g transform={`translate(${x} 104)`}>
    <g className="tank-view__fern">
      {[-50, -25, 0, 25, 50].map((angle) => (
        <ellipse
          cy={-tall / 2}
          key={angle}
          rx={tall / 7}
          ry={tall / 2}
          transform={`rotate(${angle})`}
        />
      ))}
    </g>
  </g>
);

/** A spotted toadstool at `x`. */
const Toadstool = ({ x }: { readonly x: number }) => (
  <g transform={`translate(${x} 104)`}>
    <rect fill="#fff9e8" height="10" rx="2" width="5" x="-2.5" y="-10" />
    <path d="M-9 -9 a9 7 0 0 1 18 0 z" fill="#ef8f86" />
    <circle cx="-3" cy="-12" fill="#fff9e8" r="1.4" />
    <circle cx="3" cy="-13" fill="#fff9e8" r="1.2" />
  </g>
);

/** The little creature that lives in each: a ladybird, a snail or a gecko. */
const Creature = ({ kind, look }: TerrariumViewProps) => {
  if (kind === "moss-jar") {
    return (
      <g transform="translate(92 99)">
        <g
          className="tank-view__crawl"
          style={{ "--reach": "52px", "--crawl": "11s" } as CSSProperties}
        >
          <circle fill="#d9534a" r="4" />
          <path d="M0 -4 v8" stroke="#2f3b38" strokeWidth="0.8" />
          <circle cx="4" fill="#2f3b38" r="1.8" />
        </g>
      </g>
    );
  }

  if (kind === "terrarium") {
    return (
      <g transform="translate(60 102)">
        <g
          className="tank-view__crawl"
          data-hiding={look.tend === "neglected"}
          style={{ "--reach": "110px", "--crawl": "26s" } as CSSProperties}
        >
          <path
            className="tank-view__snail-body"
            d="M-6 0 h18 q4 0 3 -3 l-2 -6 m-2 6 l2 -7"
            fill="#f2c9a0"
            stroke="#f2c9a0"
            strokeWidth="1.5"
          />
          <circle cx="-1" cy="-6" fill="#c99b6d" r="7" />
          <path d="M-1 -6 m-3 0 a3 3 0 1 1 3 3" fill="none" stroke="#a97c5a" strokeWidth="1.3" />
        </g>
      </g>
    );
  }

  return (
    <>
      <path d="M30 108 L150 56" stroke="#a97c5a" strokeLinecap="round" strokeWidth="7" />
      <g transform="translate(40 99)">
        <g className="tank-view__climb" data-resting={look.tend === "neglected"}>
          <g transform="rotate(-23)">
            <ellipse fill="#9cc46a" rx="11" ry="4" />
            <ellipse cx="12" fill="#9cc46a" rx="5" ry="3.5" />
            <path
              d="M-10 0 q-10 0 -14 6"
              fill="none"
              stroke="#9cc46a"
              strokeLinecap="round"
              strokeWidth="3"
            />
            <circle cx="14" cy="-1.5" fill="#2f3b38" r="1" />
          </g>
        </g>
      </g>
    </>
  );
};

/**
 * A terrarium on its card: a moss jar with a toadstool and a ladybird, a
 * glasshouse of ferns with a snail on its rounds, or a vivarium with a gecko
 * up its branch. Its plants go from green to brown as it dries out, the
 * snail hides in its shell and the gecko lies low; just misted, droplets run
 * down the glass, smudged as it's kept.
 */
export const TerrariumView = ({ kind, look }: TerrariumViewProps) => {
  const { glass, from, to } = shapes[kind];
  const clip = `tank-view-glass-${kind}`;
  const middle = (from + to) / 2;
  const span = to - from;

  return (
    <svg aria-hidden="true" className="tank-view__picture" viewBox="0 0 240 120">
      <defs>
        <clipPath id={clip}>
          <path d={glass} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clip})`}>
        <rect className="tank-view__air" height="120" width="240" />
        <rect fill="#8a6a4e" height="16" width="240" y="102" />
        {kind === "vivarium" && <ellipse cx="190" cy="105" fill="#a9d6dc" rx="22" ry="4" />}
        <Fern tall={span > 100 ? 46 : 26} x={from + span * 0.18} />
        <Fern tall={span > 100 ? 36 : 20} x={from + span * 0.82} />
        {span > 100 && <Fern tall={28} x={middle + 10} />}
        <ellipse
          className="tank-view__moss"
          cx={middle - span * 0.12}
          cy="104"
          rx={span * 0.14}
          ry="9"
        />
        <ellipse
          className="tank-view__moss"
          cx={middle + span * 0.2}
          cy="105"
          rx={span * 0.1}
          ry="6"
        />
        <Toadstool x={middle + span * 0.06} />
        <Creature kind={kind} look={look} />
        {look.tended &&
          scatter(10, 5).map((spot, index) => (
            <ellipse
              className="tank-view__drop"
              cx={from + 8 + spot * (span - 16)}
              cy={40}
              key={index}
              rx="1.6"
              ry="2.4"
              style={{ "--run-delay": `-${spot * 4}s` } as CSSProperties}
            />
          ))}
        {scatter(marksAt[look.clean], 9).map((spot, index) => (
          <ellipse
            className="tank-view__smudge"
            cx={from + spot * span}
            cy={46 + ((index * 19) % 44)}
            key={index}
            rx={7 + (index % 3) * 3}
            ry={5 + (index % 2) * 2}
          />
        ))}
      </g>
      <path className="tank-view__glass" d={glass} />
      {kind === "moss-jar" && <rect fill="#c9a27a" height="12" rx="3" width="56" x="92" y="20" />}
      {kind === "vivarium" && <rect fill="#76837f" height="8" rx="2" width="224" x="8" y="14" />}
      <path className="tank-view__shine" d={`M${from + 12} 60 l10 -10`} />
    </svg>
  );
};
