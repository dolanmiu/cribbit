import {
  type Block,
  drumOf,
  type Flight,
  flightWidth,
  isJoined,
  lookAt,
  onFlight,
  type Path,
  sharesOf,
  sideEnds,
  sides,
  type Vec2,
  wellFrom,
} from "@punktown/crib/ground";

import { mixed, townColours } from "../look/paints";
import { onFloor, type Sheets, type Vec3 } from "../sheet/sheet";
import { footOf, townSize } from "../size";
import type { Site } from "../walls/raiseWalls";
import { cutOut } from "./cutOut";
import { wellsOn } from "./wells";

/** Clear of what's left of the floor when it isn't there, which it lies on. */
const over = 0.003;

/** How many sides the floor of a round tower has: as many as its wall. */
const roundFloor = 40;

/** The colour of the edge of a floor, seen where it's open. */
const edgeColour = mixed(townColours.floor, townColours.trim, 0.5);

/** An edge of a floor, from one place to the next, as deep as the floor is thick. */
const edge = (sheets: Sheets, top: number, from: Vec2, to: Vec2, away: Vec2): void => {
  const at = ({ x, z }: Vec2, y: number): Vec3 => [x, y, z];

  sheets.face("plain", {
    corners: [
      at(from, top - townSize.ledge.thick),
      at(to, top - townSize.ledge.thick),
      at(to, top),
      at(from, top),
    ],
    facing: [(from.x + to.x) / 2 - away.x, 0, (from.z + to.z) / 2 - away.z],
    colour: edgeColour,
    solid: true,
  });
};

/** The edges round the well over a flight. Its head has none: that's the last step. */
const wellEdges = (sheets: Sheets, top: number, flight: Flight): void => {
  const shares = sharesOf(flight, wellFrom, 1).map((share) => share * flight.run);

  for (const aside of [flightWidth / 2, -flightWidth / 2]) {
    for (const [index, gone] of shares.slice(0, -1).entries()) {
      const next = shares[index + 1];

      edge(
        sheets,
        top,
        onFlight(flight, gone, aside),
        onFlight(flight, next, aside),
        // They look in over the well, away from the floor.
        onFlight(flight, (gone + next) / 2, aside * 2),
      );
    }
  }

  edge(
    sheets,
    top,
    onFlight(flight, shares[0], -flightWidth / 2),
    onFlight(flight, shares[0], flightWidth / 2),
    onFlight(flight, shares[0] - 0.1),
  );
};

/**
 * The whole floor of an upstairs block, open over any stairs that come up to
 * it. It goes out to the middle of its walls, so it's seamless from one plot
 * of a room to the next and has an edge where a wall's cut away.
 */
export const raiseFloor = (sheets: Sheets, { grid, town, flights }: Site, block: Block): void => {
  const { plot, storey } = block;
  const { middle, corners, beside } = grid.plots[plot];

  if (storey === 0) {
    return;
  }

  const top = footOf(storey) + over;
  const isRound = lookAt(town, plot, storey)?.round === true;
  const { at: centre, radius } = drumOf(grid, town, plot, storey);
  const outline: Path = isRound
    ? Array.from({ length: roundFloor }, (_, step) => {
        const turn = (step / roundFloor) * Math.PI * 2;
        const reach = radius - townSize.wall;

        return { x: centre.x + Math.cos(turn) * reach, z: centre.z + Math.sin(turn) * reach };
      })
    : corners.map((corner) => grid.points[corner]);

  sheets.wall(onFloor(storey));

  for (const piece of cutOut(outline, wellsOn(flights, storey))) {
    sheets.face("boards", {
      corners: piece.map(({ x, z }): Vec3 => [x, top, z]),
      facing: [0, 1, 0],
      colour: townColours.floor,
      solid: true,
      uvs: piece.map(({ x, z }) => [x, z]),
    });
  }

  if (isRound) {
    outline.forEach((from, index) =>
      edge(sheets, top, from, outline[(index + 1) % outline.length], middle),
    );
  } else {
    for (const side of sides) {
      if (!isJoined(town, plot, beside[side], storey)) {
        const [from, to] = sideEnds(grid, plot, side);

        edge(sheets, top, from, to, middle);
      }
    }
  }

  for (const flight of flights) {
    if (flight.plot === plot && flight.storey + 1 === storey) {
      wellEdges(sheets, top, flight);
    }
  }

  sheets.wall(null);
};
