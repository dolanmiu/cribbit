---
version: 1
slug: "src-main-tsx"
primary_target: "src/Main.tsx"
related_targets: ["src/IsometricRtsDemo.tsx", "src/LifeHud/LifeHud.tsx"]
---

## Surface

The web app is a small interactive POC for an RTS-style isometric camera, framed as a life-sim screen: the meadow fills the whole viewport and one floating HUD tray sits at the bottom. Mode: Experience. The scene leads and the tray recedes. Sample agents, clock and modes are labelled as sample data. The camera (edge pan, WASD, recentre), clock speed, agent selection and mode selection respond; nothing else claims gameplay.

## Direction contract

THESIS: The meadow is the screen, and one paper tray at the bottom is the only chrome, as in a life-sim. It refuses the framed-stage page with a title header and a legend footer.

OWN-WORLD: Mossbell Meadow is unchanged: a warm-paper tray with a 2px warm-white rim, a dashed inset contour, the Stage Lift shadow, Kalam, sage hairlines and deep-leaf pressed states. Terracotta appears only for focus and the blocked-agent cue. Agent portraits are hand-drawn SVG critters (frog, rabbit, bear), with no emoji and no assets from an existing game.

STORY: The visitor lands inside the meadow and reads the tray: who is home and what they are doing, what time it is, and which mode is active. The status line teaches edge or WASD panning. They pan, recentre, change the clock speed, or pick an agent.

FIRST VIEWPORT: The canvas runs full-bleed, edge to edge. A bottom-centre tray up to 64rem wide sits 1rem from the bottom. On the left, three critter portraits sit with the selected one lifted, beside its name, status chip and task. In the centre are the "Mossbell Meadow" h1, the day/clock with pause/play/fast toggles, and the aria-live pan status. On the right are the recentre button and Live/Build/Shop mode buttons. A dashed "POC · sample data" tag rides the tray's top edge. Signature motion: the selected portrait lifts with an ease-out, and a blocked agent's dot breathes.

FORM: Pinned by the user: "make the 3D scene span the full width and height... add a floating UI element on the bottom, so it's like a Sims game", choosing the "Sims-style mock" (agent portraits, mode tabs, time controls). seed: none (pinned).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
