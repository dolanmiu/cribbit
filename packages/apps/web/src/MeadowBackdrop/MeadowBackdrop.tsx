import { Canvas } from "@react-three/fiber";
import type { ReactNode } from "react";

import { noStairs, yardOf } from "@punktown/crib/ground";

import { eyeOf, homeOrbit, lens } from "../camera/orbit";
import { InkedPicture } from "../InkedPicture/InkedPicture";
import { Woods } from "../MeadowCritters/Woods/Woods";
import { MeadowScenery } from "../MeadowScenery/MeadowScenery";
import { SceneBoundary } from "../SceneBoundary/SceneBoundary";
import { TownHouses } from "../TownHouses/TownHouses";
import { harbour } from "./harbour";

import "../isometric.css";
import "./meadowBackdrop.css";

/** Further off than the meadow opens, so the whole island lies behind the card. */
const backdrop = { ...homeOrbit, x: 0, z: 0, away: 46 };

/** Nobody's home to look in on. */
const allShut = () => null;

const woods = yardOf(harbour, [], 0).trees;

/**
 * A harbour town lying still under a navy wash, behind whatever stands
 * between a visitor and their crib: signing in, or the crib opening. It's only
 * scenery, so a browser that can't draw it gets the plain wash instead.
 */
export const MeadowBackdrop = () => {
  return (
    <div aria-hidden className="meadow-backdrop">
      <SceneBoundary>
        <Canvas
          camera={{ position: eyeOf(backdrop), fov: lens, near: 1, far: 420 }}
          dpr={[1, 1.5]}
          flat
          gl={{ antialias: false }}
          shadows="percentage"
        >
          <MeadowScenery timeZone={null} town={harbour.town} />
          <TownHouses
            flights={noStairs.flights}
            openingOf={allShut}
            timeZone={null}
            town={harbour.town}
          />
          <Woods trees={woods} />
          <InkedPicture />
        </Canvas>
      </SceneBoundary>
    </div>
  );
};

/** A whole page of the still meadow, holding one card or notice in its middle. */
export const MeadowPage = ({ children }: { children: ReactNode }) => {
  return (
    <main className="meadow-page">
      <MeadowBackdrop />
      {children}
    </main>
  );
};

/** A small note over the still meadow, for a moment's wait or a problem. */
export const MeadowNotice = ({ children }: { children: ReactNode }) => {
  return (
    <MeadowPage>
      <p className="meadow-page__notice" role="status">
        {children}
      </p>
    </MeadowPage>
  );
};
