import { Canvas } from "@react-three/fiber";
import type { ReactNode } from "react";

import { eyeOf, homeOrbit, lens } from "../camera/orbit";
import { InkedPicture } from "../InkedPicture/InkedPicture";
import { MeadowScenery } from "../MeadowScenery/MeadowScenery";
import { SceneBoundary } from "../SceneBoundary/SceneBoundary";

import "../isometric.css";
import "./meadowBackdrop.css";

/** Further off than the meadow opens, so the whole island lies behind the card. */
const backdrop = { ...homeOrbit, x: 0, z: 0, away: 46 };

/**
 * The meadow lying still under a light deep-leaf wash, behind whatever stands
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
          <MeadowScenery timeZone={null} />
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

/** A small paper note over the still meadow, for a moment's wait or a problem. */
export const MeadowNotice = ({ children }: { children: ReactNode }) => {
  return (
    <MeadowPage>
      <p className="meadow-page__notice" role="status">
        {children}
      </p>
    </MeadowPage>
  );
};
