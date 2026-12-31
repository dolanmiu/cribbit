import {
  type Block,
  type Flight,
  flightSteps,
  flightWidth,
  isOver,
  onFlight,
  sharesOf,
  storeyHeight,
  type Vec2,
  wellFrom,
} from "@punktown/crib/ground";

import { mixed, townColours } from "../look/paints";
import { onFloor, type Sheets, type Stuff, type Vec3 } from "../sheet/sheet";
import { footOf, townSize } from "../size";
import { railHigh } from "../trimmings/handrail";
import type { Site } from "../walls/raiseWalls";

/** How deep the boards either side of the steps go under them. */
const stringer = 0.2;

/** How thick a rail is, and how far in from the side of the steps it runs. */
const rail = { wide: 0.024, inset: 0.03 } as const;

/** How far short of its head the way off a flight starts, where no rail goes. */
const wayOff = 0.24;

/** The colours of the steps: boards worn paler than the floor, with a shadow under each. */
const wood = {
  tread: mixed(townColours.planks, townColours.floor, 0.5),
  riser: mixed(townColours.planks, townColours.timber, 0.25),
  side: townColours.planks,
} as const;

/** Places on and about a flight, as far along it, as far aside and as high up as they're asked for. */
type OnFlight = (gone: number, aside: number, up: number) => Vec3;

const placesOn = (flight: Flight): OnFlight => {
  const foot = footOf(flight.storey);

  return (gone, aside, up) => {
    const { x, z } = onFlight(flight, gone, aside);

    return [x, foot + up, z];
  };
};

/** Which way it is from one place on the ground to another. */
const from = (a: Vec3, b: Vec3): Vec3 => [b[0] - a[0], 0, b[2] - a[2]];

/**
 * The steps of a flight, each a board to tread on and one up to it, between two
 * long boards at the sides, with room to see under them. The last is level with
 * the floor it comes up to.
 */
const raiseSteps = (sheets: Sheets, flight: Flight): void => {
  const at = placesOn(flight);
  const { run } = flight;
  const [deep, high] = [run / flightSteps, storeyHeight / flightSteps];
  const half = flightWidth / 2;
  const face = (corners: readonly Vec3[], facing: Vec3, colour: string, stuff: Stuff = "plain") =>
    sheets.face(stuff, { corners, facing, colour, solid: true });
  /** How high the underside of the flight is, so far along it. */
  const under = (gone: number) => Math.max(0, (gone / run) * storeyHeight - stringer);

  for (let step = 0; step < flightSteps; step += 1) {
    const [near, far] = [step * deep, (step + 1) * deep];
    const top = (step + 1) * high;
    const middle = at((near + far) / 2, 0, 0);

    face(
      [at(near, -half, top), at(far, -half, top), at(far, half, top), at(near, half, top)],
      [0, 1, 0],
      wood.tread,
    );
    face(
      [
        at(near, -half, top - high),
        at(near, half, top - high),
        at(near, half, top),
        at(near, -half, top),
      ],
      from(middle, at(near, 0, 0)),
      wood.riser,
    );

    for (const aside of [half, -half]) {
      face(
        [
          at(near, aside, under(near)),
          at(far, aside, under(far)),
          at(far, aside, top),
          at(near, aside, top),
        ],
        from(middle, at((near + far) / 2, aside, 0)),
        wood.side,
      );
    }

    if (under(far) > 0) {
      const back = from(middle, at(far, 0, 0));

      face(
        [
          at(near, -half, under(near)),
          at(near, half, under(near)),
          at(far, half, under(far)),
          at(far, -half, under(far)),
        ],
        [back[0], -deep, back[2]],
        wood.riser,
      );
    }
  }

  // The floor it comes up to hides its head, until that's cut away.
  const head = run - townSize.sliver;

  face(
    [
      at(head, -half, under(run)),
      at(head, half, under(run)),
      at(head, half, storeyHeight),
      at(head, -half, storeyHeight),
    ],
    from(at(head - deep, 0, 0), at(head, 0, 0)),
    wood.riser,
  );
};

/** A thin square bar from one place to another, which is all a rail and its posts are. */
const bar = (sheets: Sheets, [a, b]: readonly [Vec3, Vec3], across: Vec2, colour: string): void => {
  const { wide } = rail;
  const upright = Math.abs(b[1] - a[1]) > Math.hypot(b[0] - a[0], b[2] - a[2]) * 4;
  const along = { x: -across.z, z: across.x };
  // Square on to the way it goes: up and down for a rail, and along for a post.
  const other: Vec3 = upright ? [along.x * wide, 0, along.z * wide] : [0, wide, 0];
  const out: Vec3 = [across.x * wide, 0, across.z * wide];
  const corner = (end: Vec3, side: number, way: number): Vec3 => [
    end[0] + out[0] * side + other[0] * way,
    end[1] + other[1] * way,
    end[2] + out[2] * side + other[2] * way,
  ];

  for (const way of [1, -1]) {
    sheets.face("plain", {
      corners: [corner(a, -1, way), corner(b, -1, way), corner(b, 1, way), corner(a, 1, way)],
      facing: [other[0] * way, other[1] * way, other[2] * way],
      colour,
      solid: true,
    });
    sheets.face("plain", {
      corners: [corner(a, way, -1), corner(b, way, -1), corner(b, way, 1), corner(a, way, 1)],
      facing: [out[0] * way, 0, out[2] * way],
      colour,
      solid: true,
    });
  }
};

/** A rail along the side of a flight that's open to the room, at a height for each place along it. */
const railAlong = (
  sheets: Sheets,
  flight: Flight,
  [start, end]: readonly [number, number],
  footAt: (gone: number) => number,
): void => {
  const at = placesOn(flight);
  const aside = flightWidth / 2 - rail.inset;
  const places = sharesOf(flight, start / flight.run, end / flight.run).map(
    (share) => share * flight.run,
  );
  const acrossAt = (gone: number): Vec2 => {
    const way = from(at(gone, 0, 0), at(gone, 1, 0));

    return { x: way[0], z: way[2] };
  };

  for (const [index, gone] of places.slice(0, -1).entries()) {
    const next = places[index + 1];

    bar(
      sheets,
      [at(gone, aside, footAt(gone) + railHigh), at(next, aside, footAt(next) + railHigh)],
      acrossAt((gone + next) / 2),
      townColours.trim,
    );
  }

  for (const gone of [start, (start + end) / 2, end]) {
    bar(
      sheets,
      [at(gone, aside, footAt(gone)), at(gone, aside, footAt(gone) + railHigh)],
      acrossAt(gone),
      townColours.piles,
    );
  }
};

/** The rail round the well a flight comes up through, on the floor above it, but for the way off. */
const raiseGuard = (sheets: Sheets, flight: Flight): void => {
  const at = placesOn(flight);
  const start = flight.run * wellFrom - rail.inset;
  const aside = flightWidth / 2 - rail.inset;
  const along = from(at(start, 0, 0), at(start + 0.1, 0, 0));
  const long = Math.hypot(along[0], along[2]);

  railAlong(sheets, flight, [start, flight.run - wayOff], () => storeyHeight);
  bar(
    sheets,
    [at(start, -aside, storeyHeight + railHigh), at(start, aside, storeyHeight + railHigh)],
    { x: along[0] / long, z: along[2] / long },
    townColours.trim,
  );
  bar(
    sheets,
    [at(start, -aside, storeyHeight), at(start, -aside, storeyHeight + railHigh)],
    { x: along[0] / long, z: along[2] / long },
    townColours.piles,
  );
};

/**
 * The stairs to do with a block: the flight up from it, with a rail on the side
 * that's open to the room, and the rail round the well of the one that comes up
 * to it, where there isn't another flight on over that.
 */
export const raiseFlights = (sheets: Sheets, { flights }: Site, { plot, storey }: Block): void => {
  sheets.wall(onFloor(storey));

  for (const flight of flights.filter((each) => each.plot === plot)) {
    if (flight.storey === storey) {
      raiseSteps(sheets, flight);
      railAlong(
        sheets,
        flight,
        [flight.run / flightSteps, flight.run - 0.05],
        (gone) => (gone / flight.run) * storeyHeight,
      );
    } else if (flight.storey + 1 === storey && !flights.some((next) => isOver(next, flight))) {
      raiseGuard(sheets, flight);
    }
  }

  sheets.wall(null);
};
