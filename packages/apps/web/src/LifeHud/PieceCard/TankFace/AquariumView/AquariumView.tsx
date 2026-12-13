import type { CSSProperties } from "react";

import type { TankLook } from "../../../../FurnitureModel/TankPieces/tankLook";
import { marksAt, scatter } from "../tankViews";

type AquariumKind = "fishbowl" | "fish-tank" | "aquarium";

type AquariumViewProps = {
  readonly kind: AquariumKind;
  readonly look: TankLook;
};

/** The glass each aquarium is, and where its fish have room to swim, across and down. */
const shapes: Readonly<
  Record<AquariumKind, { readonly fish: number; readonly from: number; readonly reach: number }>
> = {
  fishbowl: { fish: 1, from: 92, reach: 50 },
  "fish-tank": { fish: 4, from: 40, reach: 150 },
  aquarium: { fish: 7, from: 30, reach: 175 },
};

/** The colours the fish come in, one after another. */
const fishColours = ["#f39a4c", "#6fb6de", "#e98f9a", "#f1c96e", "#c992bd", "#ef8f86", "#6fb6de"];

/** A fish facing right, centred where it's put. */
const FishShape = ({ colour }: { readonly colour: string }) => (
  <>
    <path d="M-7 0 L-15 -6 L-13 0 L-15 6 Z" fill="#f7c27d" />
    <ellipse fill={colour} rx="9" ry="5.5" />
    <circle cx="4.5" cy="-1.5" fill="#2f3b38" r="1.2" />
  </>
);

/** A strand of waterweed rooted at `x`, swaying. */
const Weed = ({ x, tall }: { readonly x: number; readonly tall: number }) => (
  <path
    className="tank-view__sway"
    d={`M${x} 108 C ${x - 8} ${108 - tall / 3}, ${x + 8} ${108 - (tall * 2) / 3}, ${x} ${108 - tall}`}
    fill="none"
    stroke="#6f9868"
    strokeLinecap="round"
    strokeWidth="4"
    style={{ "--sway-delay": `-${x / 40}s` } as CSSProperties}
  />
);

/** What stands on the tank's floor: a castle in a fish tank, coral and a chest in an aquarium. */
const Decor = ({ kind }: { readonly kind: AquariumKind }) => {
  if (kind === "fishbowl") {
    return (
      <g fill="#aaa190">
        <ellipse cx="108" cy="108" rx="7" ry="4" />
        <ellipse cx="132" cy="109" rx="9" ry="4.5" />
      </g>
    );
  }

  if (kind === "fish-tank") {
    return (
      <g aria-hidden="true">
        <rect fill="#d3ccbc" height="22" width="30" x="150" y="86" />
        <rect fill="#d3ccbc" height="34" width="9" x="146" y="74" />
        <rect fill="#d3ccbc" height="34" width="9" x="175" y="74" />
        <path d="M160 108 v-8 a5 5 0 0 1 10 0 v8 z" fill="#aaa190" />
        <Weed tall={58} x={30} />
        <Weed tall={44} x={40} />
        <Weed tall={62} x={205} />
      </g>
    );
  }

  return (
    <g aria-hidden="true">
      <path
        d="M40 108 v-22 m0 8 l-9 -10 m9 4 l8 -12"
        stroke="#ef8f86"
        strokeLinecap="round"
        strokeWidth="5"
      />
      <path d="M62 108 v-16 m0 6 l7 -9" stroke="#c992bd" strokeLinecap="round" strokeWidth="5" />
      <path
        d="M186 108 v-20 m0 6 l-8 -8 m8 2 l7 -10"
        stroke="#e98f9a"
        strokeLinecap="round"
        strokeWidth="5"
      />
      <rect fill="#a97c5a" height="12" rx="2" width="22" x="120" y="96" />
      <path d="M120 97 a11 7 0 0 1 22 0 z" fill="#d6a94e" />
      <circle cx="131" cy="99" fill="#f1c96e" r="2.5" />
      <Weed tall={64} x={212} />
      <Weed tall={50} x={24} />
    </g>
  );
};

/**
 * An aquarium on its card: a goldfish going round its bowl, or little fish
 * swimming back and forth past waterweed, a castle or coral, in water as
 * clear or as murky as it's kept. Going hungry, the fish hang at the surface
 * for food; just fed, flakes drift down among them.
 */
export const AquariumView = ({ kind, look }: AquariumViewProps) => {
  const { fish, from, reach } = shapes[kind];
  const bowl = kind === "fishbowl";
  const clip = `tank-view-water-${kind}`;
  const hungry = look.tend === "neglected";
  const lanes = scatter(fish, 3);

  return (
    <svg aria-hidden="true" className="tank-view__picture" viewBox="0 0 240 120">
      <defs>
        <clipPath id={clip}>
          {bowl ? (
            <circle cx="120" cy="66" r="50" />
          ) : (
            <rect height="88" rx="6" width="212" x="14" y="22" />
          )}
        </clipPath>
      </defs>
      <g clipPath={`url(#${clip})`}>
        <rect className="tank-view__water" height="90" width="240" x="0" y={bowl ? 34 : 26} />
        {scatter(marksAt[look.clean], 7).map((spot, index) => (
          <ellipse
            className="tank-view__algae"
            cx={20 + spot * 200}
            cy={40 + ((index * 23) % 50)}
            key={index}
            rx={6 + (index % 3) * 3}
            ry={5 + (index % 2) * 2}
          />
        ))}
        <rect fill="#d9c7a4" height="14" width="240" x="0" y="106" />
        <Decor kind={kind} />
        {Array.from(
          { length: kind === "aquarium" ? 2 : kind === "fish-tank" ? 1 : 0 },
          (_, stone) => (
            <g key={stone} transform={`translate(${stone === 0 ? 96 : 170} 106)`}>
              {[0, 1, 2, 3].map((bubble) => (
                <circle
                  className="tank-view__bubble"
                  fill="#ffffff"
                  key={bubble}
                  r={1.6 + (bubble % 2)}
                  style={{ "--rise-delay": `-${bubble * 0.6 + stone * 0.3}s` } as CSSProperties}
                />
              ))}
            </g>
          ),
        )}
        {lanes.map((lane, index) => (
          <g
            key={index}
            transform={`translate(${from} ${hungry ? 34 + (index % 2) * 5 : 44 + lane * 50})`}
          >
            <g
              className="tank-view__fish"
              style={
                {
                  "--reach": `${reach}px`,
                  "--swim": `${(hungry ? 14 : 7) + lane * 4}s`,
                  "--swim-delay": `-${index * 1.9}s`,
                } as CSSProperties
              }
            >
              <FishShape colour={fishColours[index % fishColours.length]} />
            </g>
          </g>
        ))}
        {look.tended &&
          scatter(9, 11).map((spot, index) => (
            <rect
              className="tank-view__flake"
              fill="#f2a072"
              height="3"
              key={index}
              style={{ "--sink-delay": `-${spot * 3}s` } as CSSProperties}
              width="3"
              x={bowl ? 104 + spot * 32 : 90 + spot * 60}
              y={bowl ? 38 : 28}
            />
          ))}
      </g>
      {bowl ? (
        <>
          <circle className="tank-view__glass" cx="120" cy="66" r="50" />
          <path className="tank-view__shine" d="M90 46 a36 36 0 0 1 18 -18" />
        </>
      ) : (
        <>
          <rect className="tank-view__glass" height="88" rx="6" width="212" x="14" y="22" />
          <rect fill="#76837f" height="8" rx="2" width="220" x="10" y="14" />
          <path className="tank-view__shine" d="M28 36 l16 -8" />
        </>
      )}
    </svg>
  );
};
