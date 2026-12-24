import { pieces } from "./Stage/pieces";
import type { SampleName } from "./useSampleView";

/** Every view on offer, by what it shows, since a card can hide its furniture. */
export const Views = ({
  open,
  onOpen,
}: {
  open: SampleName | undefined;
  onOpen: (name: SampleName) => void;
}) => {
  return (
    <nav aria-label="Views" className="gallery-views">
      {pieces.map(({ name, shows }) => (
        <a
          aria-current={open === name ? "true" : undefined}
          href={`#${name}`}
          key={name}
          onClick={() => onOpen(name)}
        >
          {shows}
        </a>
      ))}
    </nav>
  );
};
