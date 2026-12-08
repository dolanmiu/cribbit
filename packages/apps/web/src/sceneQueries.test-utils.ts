/** The parts of a test-renderer node these predicates read. */
type SceneNode = {
  readonly type: string;
  readonly props: Readonly<Record<string, unknown>>;
};

/**
 * Predicates for the React Three test renderer's `find` and `findAll`. Its own
 * `findByProps` helpers are synchronous but share Testing Library's async names,
 * which its lint rules would then flag as never awaited.
 */
export const named = (name: string) => {
  return (node: SceneNode) => node.props.name === name;
};

export const namedLike = (prefix: string) => {
  return (node: SceneNode) =>
    typeof node.props.name === "string" && node.props.name.startsWith(prefix);
};

export const ofType = (type: string) => {
  return (node: SceneNode) => node.type === type;
};
