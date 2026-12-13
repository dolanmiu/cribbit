import { useEffect, useRef } from "react";

import "./bathBlurs.css";

type BlurProps = {
  readonly critterId: string;
  readonly blurs: Map<string, HTMLElement>;
};

/** One critter's blur, which tells the meadow it's there so it can be kept over the critter. */
const Blur = ({ critterId, blurs }: BlurProps) => {
  const ref = useRef<HTMLLIElement>(null);

  useEffect(() => {
    const blur = ref.current;

    if (blur === null) {
      return undefined;
    }

    blurs.set(critterId, blur);

    return () => {
      blurs.delete(critterId);
    };
  }, [blurs, critterId]);

  return <li className="bath-blur" data-shown="false" ref={ref} />;
};

type BathBlursProps = {
  readonly critters: readonly { readonly id: string }[];
  /** Each critter's blur, by critter, for the meadow to keep over it (`BlurAnchors`). */
  readonly blurs: Map<string, HTMLElement>;
};

/**
 * A soft, frosted blur for each critter, shown over it while it's in the
 * shower or the bath, as a life sim spares its people's blushes. Only the
 * page can blur what's behind it, so the blurs sit on the page over the
 * meadow, one ready for each critter; the meadow shows a critter's once it
 * steps in, and keeps it over its body as it scrubs and the camera moves.
 * They never take a click from the meadow, and say nothing to a screen
 * reader, since the critter's card already says it's washing.
 */
export const BathBlurs = ({ critters, blurs }: BathBlursProps) => {
  return (
    <ul aria-hidden="true" className="bath-blurs">
      {critters.map(({ id }) => (
        <Blur blurs={blurs} critterId={id} key={id} />
      ))}
    </ul>
  );
};
