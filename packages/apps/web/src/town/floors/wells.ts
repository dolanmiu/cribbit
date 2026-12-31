import { type Flight, type Patch, wellOf } from "@punktown/crib/ground";

/** Where the floor of a storey is open, over the stairs that come up to it. */
export const wellsOn = (flights: readonly Flight[], storey: number): Patch[] =>
  flights.filter((flight) => flight.storey + 1 === storey).flatMap(wellOf);
