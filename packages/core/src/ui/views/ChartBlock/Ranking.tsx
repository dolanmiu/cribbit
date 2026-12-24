import type { Series } from "./scale";

/** Things in order of size, each a bar with its amount at the end. */
export const Ranking = ({
  series,
  write,
}: {
  series: Series | undefined;
  write: (value: number) => string;
}) => {
  const points = [...(series?.points ?? [])].sort((one, other) => other.y - one.y);
  const most = Math.max(1, ...points.map(({ y }) => y));

  return (
    <ol className="view-ranking">
      {points.map(({ x, y }) => (
        <li key={x}>
          <span>{x}</span>
          <b>{write(y)}</b>
          <i style={{ width: `${(Math.max(0, y) / most) * 100}%` }} />
        </li>
      ))}
    </ol>
  );
};
