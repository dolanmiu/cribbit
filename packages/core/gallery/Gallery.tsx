import { useEffect, useState } from "react";

import { Parts } from "./Parts/Parts";
import { pieces } from "./Stage/pieces";
import { Stage } from "./Stage/Stage";
import type { SampleName } from "./useSampleView";
import { Views } from "./Views";

const nameInHash = (): SampleName | undefined => {
  return pieces.find(({ name }) => `#${name}` === window.location.hash)?.name;
};

/** The kit at work in the meadow, then what it's made of. */
export const Gallery = () => {
  const [open, setOpen] = useState<SampleName | undefined>(() => nameInHash() ?? "calendar");

  useEffect(() => {
    const follow = () => setOpen((held) => nameInHash() ?? held);

    window.addEventListener("hashchange", follow);

    return () => window.removeEventListener("hashchange", follow);
  }, []);

  return (
    <>
      <header className="gallery-bar">
        <div>
          <h1>PunkTown view kit</h1>
          <p>All the data is made up.</p>
        </div>
        <Views onOpen={setOpen} open={open} />
      </header>
      <main>
        <Stage onOpen={setOpen} open={open} />
        <Parts />
      </main>
    </>
  );
};
