import { useId } from "react";

/** The G's outline, from Google's sign-in button artwork, which centres it on (20, 20). */
const outline =
  "M29.3987 18.1814H19.9849V22.0445H25.3598C25.1286 23.294 24.4294 24.3596 23.3676 25.0712C22.4746 25.6716 21.3266 26.0211 19.9849 26.0211C17.3864 26.0211 15.1823 24.2666 14.3947 21.9004C14.1952 21.2989 14.0853 20.6599 14.0853 19.9983C14.0853 19.3367 14.1952 18.6966 14.3947 18.0962C15.1823 15.7311 17.3864 13.9755 19.9849 13.9755C21.4524 13.9755 22.767 14.4816 23.8039 15.4713L26.6653 12.6057C24.936 10.9908 22.6786 10 19.9849 10C16.0832 10 12.705 12.2414 11.0618 15.5076C10.383 16.8592 10 18.3834 10 19.9994C10 21.6155 10.383 23.1396 11.0618 24.4913C12.705 27.7597 16.0832 30 19.9849 30C22.6797 30 24.9485 29.1137 26.6018 27.5861C28.4887 25.8452 29.5732 23.2702 29.5732 20.2275C29.5732 19.5182 29.5131 18.835 29.3987 18.1825V18.1814Z";

/** Google's colours swept round the G, as stops of a conic gradient, in degrees. */
const sweep: readonly (readonly [colour: string, angle: number])[] = [
  ["rgb(255 70 65)", 0],
  ["rgb(255 70 65)", 4.14555],
  ["rgb(49 134 255)", 39.154],
  ["rgb(49 134 255)", 72.0044],
  ["rgb(0 165 183)", 96.7463],
  ["rgb(14 188 95)", 120.897],
  ["rgb(14 188 95)", 154.722],
  ["rgb(108 196 0)", 179.136],
  ["rgb(255 204 0)", 203.588],
  ["rgb(255 211 20)", 226.915],
  ["rgb(255 204 0)", 251.688],
  ["rgb(255 106 43)", 273.129],
  ["rgb(253 70 65)", 289.305],
  ["rgb(255 70 65)", 359.593],
  ["rgb(255 70 65)", 360],
];

const conic = `conic-gradient(from 90deg, ${sweep
  .map(([colour, angle]) => `${colour} ${angle}deg`)
  .join(", ")})`;

/** Soft washes of blue, red and pink over the sweep, each blurred like the sweep itself. */
const washes: readonly {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  turn?: number;
  fill: string;
}[] = [
  { cx: 20.0496, cy: 20.2413, rx: 5.39634, ry: 2.83537, turn: 24.4473, fill: "#3186FF" },
  { cx: 33.3538, cy: 18.2155, rx: 7.43918, ry: 3.09357, fill: "#3186FF" },
  { cx: 25.2744, cy: 16.2195, rx: 7.40854, ry: 2.37805, fill: "#FF4641" },
  { cx: 29.5427, cy: 12.9268, rx: 7.40854, ry: 2.37805, fill: "#FF5B8B" },
  { cx: 24.4817, cy: 19.878, rx: 8.5061, ry: 3.10976, fill: "#3186FF" },
  { cx: 25.1842, cy: 14.0197, rx: 4.53882, ry: 2.37805, turn: -28.6599, fill: "#FF4641" },
];

/**
 * Google's full-colour G, drawn as the sign-in button artwork Google publishes
 * draws it: a blurred conic sweep of its colours and a few washes over it, cut
 * to the G. The branding guidelines forbid redrawing, recolouring or resizing
 * it, so it stays this artwork at 20px rather than an icon-set G.
 */
export const GoogleG = ({ className }: { className?: string }) => {
  // Each copy on a page needs its own ids for the shapes it refers to.
  const id = useId().replace(/[^\w-]/g, "");
  const [cut, round, blur] = ["cut", "round", "blur"].map((part) => `google-g-${part}-${id}`);

  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      focusable="false"
      height="20"
      viewBox="10 10 20 20"
      width="20"
    >
      <defs>
        <mask
          height="20"
          id={cut}
          maskUnits="userSpaceOnUse"
          style={{ maskType: "alpha" }}
          width="20"
          x="10"
          y="10"
        >
          <path d={outline} fill="#fff" />
        </mask>
        <clipPath id={round}>
          <ellipse cx="20.1283" cy="19.7927" rx="12.8691" ry="12.886" />
        </clipPath>
        <filter
          colorInterpolationFilters="sRGB"
          filterUnits="userSpaceOnUse"
          height="40"
          id={blur}
          width="40"
          x="0"
          y="0"
        >
          <feGaussianBlur stdDeviation="1" />
        </filter>
      </defs>
      <g mask={`url(#${cut})`}>
        <g filter={`url(#${blur})`}>
          <g clipPath={`url(#${round})`}>
            <g transform="matrix(0.00804129 -0.00805186 0.00804128 0.00805186 19.6819 19.7927)">
              <foreignObject height="4211.29" width="4211.29" x="-2105.64" y="-2105.64">
                <div style={{ width: "100%", height: "100%", background: conic }} />
              </foreignObject>
            </g>
          </g>
        </g>
        {washes.map(({ cx, cy, rx, ry, turn, fill }) => (
          <ellipse
            cx={cx}
            cy={cy}
            fill={fill}
            filter={`url(#${blur})`}
            key={`${cx} ${cy}`}
            rx={rx}
            ry={ry}
            transform={turn === undefined ? undefined : `rotate(${turn} ${cx} ${cy})`}
          />
        ))}
      </g>
    </svg>
  );
};
