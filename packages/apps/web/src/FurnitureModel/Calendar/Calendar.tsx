import { furnitureSpecs } from "@punktown/crib";

import { calendarPage } from "../../furniture/calendarPage";
import { Paint } from "../Paint";
import { furnitureColours as colours } from "../palette";
import { usePageTexture } from "./usePageTexture";

/** How far the board leans back on its stand, in radians. */
const lean = -0.2;

/**
 * A calendar on a wooden stand, its front facing +z, showing the month and
 * day at the top of its page and, once an agent wires up its `today` hook,
 * what's on today beneath.
 */
export const Calendar = ({ shows }: { readonly shows: Readonly<Record<string, string>> }) => {
  const { width, depth } = furnitureSpecs.calendar;
  const page = calendarPage(new Date(), shows.today ?? null);
  const picture = usePageTexture(page);

  return (
    <group name="calendar">
      <mesh castShadow position={[0, 0.025, 0]} receiveShadow>
        <boxGeometry args={[width, 0.05, depth]} />
        <Paint color={colours.darkWood} />
      </mesh>
      <group position={[0, 0.05, 0.05]} rotation-x={lean}>
        <mesh castShadow position={[0, 0.33, 0]}>
          <boxGeometry args={[width - 0.05, 0.66, 0.03]} />
          <Paint color={colours.wood} />
        </mesh>
        <mesh
          name={`calendar page: ${page.today ?? "nothing wired up"}`}
          position={[0, 0.31, 0.016]}
        >
          <planeGeometry args={[width - 0.11, 0.55]} />
          <Paint color={picture === null ? colours.paper : "#ffffff"} picture={picture} />
        </mesh>
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * 0.12, 0.62, 0.02]} rotation-y={Math.PI / 2}>
            <torusGeometry args={[0.025, 0.008, 6, 12]} />
            <Paint color={colours.leaf} />
          </mesh>
        ))}
      </group>
    </group>
  );
};
