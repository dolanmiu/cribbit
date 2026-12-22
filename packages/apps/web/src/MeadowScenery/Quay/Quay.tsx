import { pathLength } from "../../building/geometry/polyline";
import { PatternMaterial } from "../../PatternMaterial/PatternMaterial";
import { type PatternName } from "../../PatternMaterial/patterns";
import { useRibbonGeometry } from "../../ribbon/useRibbonGeometry";
import { quay } from "../sceneryLayout";
import { quayOutline } from "./quayOutline";
import { Railing } from "./Railing/Railing";

/** One course of the quay: how far up it runs, and how far it stands out past the one below the path. */
type Course = {
  readonly up: readonly [number, number];
  readonly proud: number;
  readonly color: string;
  readonly pattern: PatternName;
};

/** The quay from the seabed up: a footing at the waterline, the wall, a band of red brick, and the path. */
const courses: readonly Course[] = [
  { up: [-1.6, -0.86], proud: 0.16, color: "#6f7f92", pattern: "quayStone" },
  { up: [-0.86, -0.26], proud: 0, color: "#8b97a8", pattern: "quayStone" },
  { up: [-0.26, -0.14], proud: 0.05, color: "#b8565a", pattern: "brick" },
  { up: [-0.14, 0], proud: 0.1, color: "#c4b4ab", pattern: "paving" },
];

const middle = quayOutline(quay.width / 2);
const length = pathLength(middle);

const QuayCourse = ({ course }: { readonly course: Course }) => {
  const geometry = useRibbonGeometry(middle, [0, length], course.up, quay.width + course.proud * 2);

  return (
    <mesh castShadow geometry={geometry} receiveShadow>
      <PatternMaterial color={course.color} pattern={course.pattern} />
    </mesh>
  );
};

/**
 * The stone quay the meadow stands on, with a paved path along its top and an
 * iron railing along the edge of that. It
 * runs just outside the lot, so nothing the household builds has to share it.
 */
export const Quay = () => {
  return (
    <group name="quay">
      {courses.map((course) => (
        <QuayCourse course={course} key={course.up[0]} />
      ))}
      <Railing />
    </group>
  );
};
