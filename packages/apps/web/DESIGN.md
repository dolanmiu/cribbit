---
name: Mossbell Meadow
description: A little inked island town in a teal sea, turned in your hands like a model, under one warm-paper life-sim tray.
colors:
  paper: "#f4f0dc"
  warm-surface: "#fff9e8"
  rim: "#fffdf2"
  pale-cream: "#f0efd4"
  sky: "#7fb3b4"
  surround: "#3f9196"
  meadow: "#9cbc68"
  sage: "#7d9d7c"
  done-teal: "#8dbcc0"
  deep-leaf: "#46604e"
  text: "#475f54"
  muted-text: "#647669"
  faint-line: "#9cad8c"
  hairline: "rgb(119 147 123 / 45%)"
  ink: "#22343d"
  terracotta: "#b4756b"
  need-green: "#6f9868"
  honey: "#a97b33"
typography:
  title:
    fontFamily: "Kalam, Trebuchet MS, sans-serif"
    fontSize: "1.45rem"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.02em"
  name:
    fontFamily: "Kalam, Trebuchet MS, sans-serif"
    fontSize: "1.15rem"
    fontWeight: 700
    lineHeight: 1.1
  body:
    fontFamily: "Kalam, Trebuchet MS, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.3
  task:
    fontFamily: "Kalam, Trebuchet MS, sans-serif"
    fontSize: "0.95rem"
    fontWeight: 400
    lineHeight: 1.25
  status:
    fontFamily: "Kalam, Trebuchet MS, sans-serif"
    fontSize: "0.9rem"
    fontWeight: 400
    lineHeight: 1.3
  label:
    fontFamily: "Kalam, Trebuchet MS, sans-serif"
    fontSize: "0.85rem"
    fontWeight: 400
    lineHeight: 1.3
rounded:
  pill: "999px"
  tile: "1rem"
  card: "1.1rem"
  tray-compact: "1.2rem"
  tray: "1.4rem"
spacing:
  xs: "0.35rem"
  sm: "0.6rem"
  md: "0.85rem"
  edge: "1rem"
  lg: "1.25rem"
components:
  hud-tray:
    backgroundColor: "{colors.warm-surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.tray}"
    padding: "0.9rem 1.15rem 0.85rem"
    width: "min(calc(100% - 2rem), 66rem)"
  hud-tray-compact:
    backgroundColor: "{colors.warm-surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.tray-compact}"
    padding: "1rem 1rem 0.85rem"
    width: "min(calc(100% - 1.5rem), 34rem)"
  critter-portrait:
    backgroundColor: "#e3efd5"
    rounded: "{rounded.pill}"
    size: "3.25rem"
  critter-portrait-compact:
    backgroundColor: "#e3efd5"
    rounded: "{rounded.pill}"
    size: "2.85rem"
  status-chip-working:
    backgroundColor: "rgb(125 157 124 / 18%)"
    textColor: "#3f5a47"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0.05rem 0.55rem"
  status-chip-blocked:
    backgroundColor: "rgb(180 117 107 / 16%)"
    textColor: "#84483f"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0.05rem 0.55rem"
  status-chip-done:
    backgroundColor: "rgb(141 188 192 / 26%)"
    textColor: "#3d5f63"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0.05rem 0.55rem"
  speed-toggle-track:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.pill}"
    padding: "2px"
  speed-toggle-item:
    textColor: "{colors.muted-text}"
    rounded: "{rounded.pill}"
    size: "2rem"
  speed-toggle-item-hover:
    backgroundColor: "{colors.pale-cream}"
    textColor: "{colors.deep-leaf}"
  speed-toggle-item-pressed:
    backgroundColor: "{colors.deep-leaf}"
    textColor: "{colors.warm-surface}"
  recentre-button:
    backgroundColor: "{colors.warm-surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.pill}"
    size: "2.75rem"
  recentre-button-hover:
    backgroundColor: "{colors.pale-cream}"
    textColor: "{colors.text}"
  options-dialog:
    backgroundColor: "{colors.warm-surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.tray}"
    padding: "1.25rem 1.35rem 1.35rem"
    width: "min(calc(100% - 2rem), 52rem)"
  options-tab:
    textColor: "{colors.text}"
    typography: "{typography.body}"
    rounded: "{rounded.tile}"
    height: "2.75rem"
  options-tab-selected:
    backgroundColor: "{colors.deep-leaf}"
    textColor: "{colors.warm-surface}"
  mode-tile:
    textColor: "{colors.text}"
    typography: "{typography.label}"
    rounded: "{rounded.tile}"
    size: "3.6rem"
  mode-tile-hover:
    backgroundColor: "{colors.pale-cream}"
    textColor: "{colors.deep-leaf}"
  mode-tile-pressed:
    backgroundColor: "{colors.deep-leaf}"
    textColor: "{colors.warm-surface}"
  build-palette:
    backgroundColor: "{colors.warm-surface}"
    rounded: "{rounded.card}"
    padding: "0.45rem"
  critter-card:
    backgroundColor: "{colors.warm-surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.card}"
    padding: "0.7rem 1rem 0.85rem"
  hook-slip:
    backgroundColor: "#fffdf4"
    textColor: "{colors.text}"
    rounded: "0.9rem"
    padding: "0.55rem 0.7rem 0.4rem"
  view-switch-item-pressed:
    backgroundColor: "{colors.deep-leaf}"
    textColor: "{colors.warm-surface}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    height: "1.85rem"
  task-field:
    backgroundColor: "{colors.rim}"
    textColor: "{colors.text}"
    typography: "{typography.task}"
    rounded: "{rounded.pill}"
    height: "2.25rem"
  need-bar-track:
    backgroundColor: "{colors.rim}"
    rounded: "{rounded.pill}"
    padding: "2px"
    height: "0.8rem"
  need-bar-good:
    backgroundColor: "{colors.need-green}"
    rounded: "{rounded.pill}"
  need-bar-fair:
    backgroundColor: "{colors.honey}"
    rounded: "{rounded.pill}"
  need-bar-low:
    backgroundColor: "{colors.terracotta}"
    rounded: "{rounded.pill}"
  build-tool:
    textColor: "{colors.text}"
    typography: "{typography.label}"
    rounded: "{rounded.tile}"
    size: "3.6rem"
  mode-tile-compact:
    textColor: "{colors.text}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    height: "2.5rem"
    padding: "0 0.8rem"
  tooltip:
    backgroundColor: "{colors.text}"
    textColor: "{colors.paper}"
    typography: "{typography.label}"
    rounded: "1.5rem"
    padding: "0.375rem 0.75rem"
---

# Design System: Mossbell Meadow

## Overview

**Creative North Star: "The Pocket Meadow"**

The meadow is the screen. It's a small walled island standing in a teal sea, as in Oskar Stålberg's Townscaper: brick houses in strong flat paint, stone quays, clipped trees, everything outlined in fine ink and mirrored in the water. You turn it, tilt it and lean in to it like a model on a table. Everything a visitor needs sits in one warm-paper tray floating near the bottom, the way a life-sim keeps its household, time controls and modes at hand. The tray belongs to the same picture: cream paper with an ink edge, handwritten Kalam, and soft lift beneath it.

Density stays low and friendly. The terrain carries the visual weight, and the tray is the only chrome; Motion lives in small moments inside the tray (a portrait lifting when chosen, a blocked critter's dot breathing, need bars gliding), while the scene is the principal visual event, where the household walks to its desks, comes forward when it needs you, and rests when it's done.

**Key Characteristics:**

- A full-bleed inked island of brick, stone and grass in a teal sea that mirrors it
- A camera you turn, tilt, slide and zoom by hand, from one critter to the whole island
- One floating warm-paper tray with an ink edge and soft lift
- Hand-drawn Kalam lettering at every level, bold for names and the title
- Authored hand-drawn critter portraits and a single 1.8-stroke icon family
- Deep-leaf fills for pressed states; terracotta only for focus and "needs you"
- Life-sim need bars for the selected critter, banded green, honey and terracotta

## Colors

Teal sea and sky hold the world, strong house paints give it its colour, warm creams hold the interface, muted greens carry text and state, and one terracotta cue marks focus and critters that need attention.

### Primary

- **Moss Leaf** (meadow): The lawn, a warm yellow-green, and the island the camera turns round.
- **Meadow Sage** (sage): The root accent colour, the "working" status dot, and the tint behind the working chip.
- **Deep Leaf** (deep-leaf): The tray title, the selected critter's name, the critter card title, a refilling need's label and chevrons, the selected portrait's ring, and the fill of every pressed toggle (pause and play, mode and the critter card's view) and of the selected options tab. It is the action colour because sage fills fall below 3:1 against the paper.

### Secondary

- **Meadow Sky** (sky): The daytime sky and the haze the sea fades into. The scene's own sky follows the owner's hour (see Daylight in the Scene).
- **Meadow Surround** (surround): The sea round the island by day, and the page before the scene paints. The sea is unlit, so it starts from this colour at midday and the hour's own colour the rest of the time (see Daylight in the Scene).
- **Warm Paper** (warm-surface): The tray, the options dialog, the recentre and options buttons, and the ring around each status dot.
- **Rim White** (rim): The groove each need bar sits in, and the task field.
- **Field Cream** (paper): The speed-toggle track, tooltip text, and the root background behind the stage.
- **Pale Meadow Cream** (pale-cream): Hover fill for the recentre button, speed toggles and mode tiles.
- **Pond Teal** (done-teal): The "done" status dot, the tint behind the done and "To look over" chips, the review prompt's tint (16%) and rim (70%), whose heading is a darkened teal (#3d5f63), and the still dot over a critter bringing work to look over.
- **Need Green** (need-green): The fill of a need bar at 60 or more. It is a step darker than sage so the fill holds 3:1 against its rim-white groove.
- **Honey** (honey): The fill of a need bar from 30 to 59, a straw tone between the meadow and the terracotta cue, deep enough to hold 3.7:1 against the groove.

### Tertiary

- **Terracotta Cue** (terracotta): Focus outlines, the "blocked" status dot and its breathing halo (in the tray, and floating over a critter in the scene), the faint tint behind the "Needs you" chip (16%), whose text is a darkened terracotta (#84483f), the fill of a need bar running low (under 30), and the see-through build ghost for walls about to come down or that cannot go up.

### Neutral

- **Reading Green** (text): Default tray text, mode labels, and the tooltip fill.
- **Muted Field Text** (muted-text): The critter's task, the critter card's lede line, waiting and finished tasks, the status line, and idle pause and play toggles.
- **Faint Line Green** (faint-line): A failed task's dot and line in the critter card's task list.
- **Sage Hairline** (hairline): Zone dividers inside the tray, the purse, the dashed cards inside a dialog, and the inset edge of each need bar's groove.
- **Ink** (ink): The line round everything raised over the scene: the tray, cards, palettes, the options dialog, speech bubbles, portraits and the tray's round buttons. It's the interface's share of the ink that outlines the scene itself.

Portrait grounds are per critter: frog #e3efd5, rabbit #f6e4df, bear #f3e7d0.

### Named Rules

**The Town-Led Rule.** The strong colour belongs to the island: its houses, trees and sea. Interface surfaces are cream or paper so they stay quiet and readable over it.

**The One-Cue Rule.** Terracotta is reserved for focus, the blocked-critter cue, a need running low (its bar and the portrait's need bubble), form errors, which use the darkened #84483f as text, and build ghosts that warn of a removal or a wall that cannot stand. It appears as an outline, a dot, a halo, a faint chip tint, a need bar's slim fill or a see-through ghost, never as a broad opaque fill.

**The Deep-Leaf Press Rule.** Every pressed toggle in the tray fills with deep leaf and turns its content warm paper; hover is pale cream with deep-leaf content. Selection never uses sage as a fill.

## Typography

**Display Font:** Kalam 700 (with Trebuchet MS and sans-serif fallbacks)
**Body Font:** Kalam 400 (with Trebuchet MS and sans-serif fallbacks)
**Label Font:** Kalam 400

**Character:** Kalam's slanted, hand-drawn letterforms give the tray a field-sketch voice. Hierarchy comes from scale and weight inside a single family, never from switching to a formal or system face.

### Hierarchy

- **Title** (700, 1.45rem, line-height 1.05, -0.02em): The "Mossbell Meadow" heading in the tray's centre zone; 1.2rem on the compact tray.
- **Name** (700, 1.15rem, line-height 1.1): The selected critter's name.
- **Body** (400, 1rem, line-height 1.3): Tray text. At 700 and line-height 1.2 it titles the critter card.
- **Task** (400, 0.95rem, line-height 1.25): The selected critter's current task, one line with an ellipsis.
- **Status** (400, 0.9rem, line-height 1.3): The live status line and the critter card's lede line; the status line is 0.85rem and allowed to wrap on the compact tray.
- **Label** (400, 0.85rem, line-height 1.3): Status chips, mode labels, need labels and tooltips. It is the floor for any text.

### Named Rules

**The Handwriting-with-Readability Rule.** Hand-drawn character must not displace clear scale: names and the title are bold, and no text in the interface goes below 0.85rem.

## Layout

The stage is fixed and full-bleed: the canvas fills the viewport edge to edge, with no page header, footer or frame. Keyboard focus on the stage draws an inset 3px terracotta outline at a -6px offset, because an outset ring around a full-screen stage would fall off-screen. The page keeps a 320px minimum width and never scrolls.

One tray floats bottom-centre over the scene, 1rem from the bottom (respecting the safe-area inset), up to 66rem wide with 1rem of air either side, which leaves the centre zone room for the title and its pause and play toggle inside its dividers. It holds three zones:

- **Household** (left): the three portraits, then the selected critter's name, status chip and task.
- **Place** (centre): the crib's name, the pause and play toggle under it with the purse beside it, and the polite live status line, which says what's happening (the camera moving, Build and Buy's next step, or for twelve seconds in Live mode, who found which treasure) and stays empty otherwise: how to get around is on the Options dialog's Controls page, not the tray, separated from its neighbours by sage hairlines. There's no clock or day count: the time is the owner's own, and shows only in the scene's light.
- **Controls** (right): the recentre and options buttons, a hairline divider, then the Live, Build and Buy mode tiles.

In Live mode the selected critter's card floats 1rem above the tray over its left end, lined up with the portraits (centred over the tray on the compact tray); Build mode swaps it for the build palette over the right end, so only one raised tray shows at a time.

Above 1120px the zones sit in one row (`minmax(0, auto) | minmax(max-content, 1fr) | auto`, 1.25rem column gap). The centre never gives up its width: when the household runs out of room, its task line ends in an ellipsis instead, as it does past 16rem, and a long status chip shortens the same way. A hint under the title wraps at 12rem rather than taking the household's room. At 1120px and below the tray becomes compact: the zones stack into three rows with 0.7rem between them, the tray narrows to at most 34rem, sits 0.75rem from the bottom, and top hairlines replace the side dividers. In the compact centre zone the title and status stack on the left with pause and play on the right; mode tiles become horizontal pills, and the critter card centres over the tray as the build palette does. At 540px and below the round buttons and the mode pills each take a full row, shared out evenly, so nothing runs off the side; at 440px and below the build palette spans the tray. The buy palette spans the compact tray at any width: every aisle stays in sight (in two rows of four at 540px and below), and an aisle's pieces keep to one row that scrolls sideways. At 480px and below the critter card spans the screen and its needs run three columns, each need stacking its bar under its label, so the bars stay long enough to read in two rows.

The spacing rhythm inside the tray runs 0.35rem, 0.6rem, 0.85rem and 1.25rem, with 1rem as the distance from the viewport edge.

## Elevation & Depth

The scene earns its depth from perspective, ink outlines, toon-shaded planes, cast shadows and the sea's reflections; the interface adds one lifted object, the tray, and small lifts inside it. Its shadows are the sea's own dark blue.

### Shadow Vocabulary

- **Stage Lift** (`0 14px 30px rgb(22 44 56 / 26%)`): The tray's ambient lift over the meadow, paired with a close shadow (`0 2px 6px rgb(22 44 56 / 18%)`) that seats it. The critter card and build palette share it.
- **Pressed Groove** (inset `0 0 0 1px` sage hairline, inset `0 1px 2px rgb(83 105 93 / 14%)`): Each need bar's track, pressed into the paper rather than raised off it.
- **Portrait Rest** (a 2px ink edge, `0 4px 10px rgb(83 105 93 / 14%)`): Each portrait at rest.
- **Portrait Lift** (`0 0 0 2px` deep leaf, `0 9px 16px rgb(83 105 93 / 22%)`): The selected portrait, raised 0.5rem (0.35rem on the compact tray).

### Named Rules

**The Soft-Lift Rule.** Depth comes from diffused shadow and the ink edge, never hard offset shadows.

## Shapes

The form language is rounded and organic. The tray has 1.4rem corners (1.2rem compact) and a 2px ink edge; the cards and palettes above it have 1.1rem corners and the same edge. Portraits and status dots are circles; chips, the speed track, its toggles, the recentre button and the sample tag are pills; mode tiles are 3.6rem squares with 1rem corners that turn into pills on the compact tray.

Icons are authored in one recipe: a 24px grid, round caps and joins, no fill, a 1.8 stroke in the current colour. Portraits are hand-drawn SVG critters (frog, rabbit, bear) cropped to a circle, and each walks the scene as a low-poly figure in its portrait's colours. In the scene, the land is terraced hills with wandering stone walls and round clipped trees: the right angles are the quay, what the household builds and the work yard's fittings.

### Named Rules

**The Inked-Edge Rule.** Everything raised over the scene has one ink edge: 2px round a container, 1.5px round a control or a speech bubble. Inside it, dividers and lesser cards keep to sage hairlines, so a container never holds a second frame.

**The One-Hand Icon Rule.** Every glyph in the interface uses the shared 1.8-stroke recipe, so the set reads as one hand-inked family.

## Components

### HUD Tray

- **Character:** A paper tray laid on the meadow, holding everything the visitor needs.
- **Shape:** 1.4rem corners (1.2rem compact) and a 2px ink edge.
- **Fill and depth:** Warm paper with Stage Lift plus the close shadow.
- **Padding:** 0.9rem 1.15rem 0.85rem wide; 1rem 1rem 0.85rem compact.

### Critter Portraits

- **Character:** The household at a glance, as three hand-drawn critters.
- **Shape:** 3.25rem circles (2.85rem compact) with a 2px ink edge, on a per-critter pastel ground.
- **Hover:** Rises 0.15rem.
- **Selected:** Rises 0.5rem (0.35rem compact) with a 2px deep-leaf ring and deeper lift, easing over 320ms on `cubic-bezier(0.16, 1, 0.3, 1)`.
- **Status dot:** 0.95rem at the bottom-right, ringed in warm paper: sage for working, terracotta for blocked, pond teal for done. A blocked dot breathes a 0.3rem terracotta halo on a 2.4s ease-in-out loop.
- **Need bubble:** When a critter runs low on a need it is not yet seeing to, a 1.4rem thought bubble sits at the portrait's top-left, opposite the status dot: a rim-white circle ringed in warm paper with a 1px terracotta halo, holding that need's glyph at 0.85rem in darkened terracotta (#84483f). It rises in over 320ms and goes once the critter starts tending the need.
- **Tooltip:** Name and status, then the low need's mood when there is one ("Clover · Needs you · Getting lonely"); the portrait's accessible name reads the same.

### Status Chips

- **Style:** Pills beside the critter's name at the label size, tinted from the status colour with darkened text: working sage, "Needs you" terracotta, done teal. A done critter with finished work nobody has looked over says "To look over" instead, still in teal.
- **Working words:** While a critter's agent says what it's doing, the working chip names it instead of "Working": Reading, Writing, Searching, Running a command, Fetching from the web or Thinking, still in sage.

### Critter Card

- **Character:** The selected critter, raised out of the tray in Live mode: its needs, life-sim style, its tasks and a line to give it another, or when it works and a line to say so.
- **Shape:** The build palette's small paper tray: 1.1rem corners, the 2px ink edge and Stage Lift. It rises 0.5rem into place over 320ms. Every view shares the needs list's width, header and all, so switching never resizes it and a long name is cut with an ellipsis.
- **Header:** The critter's name in bold body type and deep leaf, with the view switch on the right: the speed toggle's field-cream track holding Needs, Tasks, Schedule and Memory as 1.85rem labelled pills, following the Deep-Leaf Press Rule. Tasks carries a small count of the tasks in hand or waiting, tinted like the working chip. The view stays as the selection moves, so a player can go down the household handing out work. On a phone the switch takes the whole row, since the tray right below names the critter. The whole card scrolls rather than run off the top of a short screen.
- **Lede:** A muted status-type line under the header. Over the needs it is the mood: the step of a meal it's making ("Cooking an omelette on the hob", "Eating porridge", "Washing up") or of its wash ("Taking a shower", "Having a bubble bath", "Brushing its teeth"), else what the critter is doing about a need ("Having a snack"), else a need running low ("Getting lonely"), else its average ("Feeling great", "Content", "A little frazzled", "Worn out"). Over the tasks it says where the critter's agent runs ("In your terminal", "Waiting for its terminal"), or that a sample critter has no agent to pick them up. Over the schedule it says when the critter is next at work ("Next at work tomorrow at 08:00.").
- **Needs:** Hunger, Energy, Fun, Social, Hygiene and Comfort in two columns of three rows, each a 1.1rem glyph from the shared family, a label, and a bar. Fixed columns keep the bars in each column aligned.
- **Bars:** A 0.8rem rim-white pill with the Pressed Groove and 2px padding, holding a pill fill whose length is the level. The fill is cel-shaded, with a hard-edged 18% white highlight over its top 40%. It bands need green at 60 and above, honey from 30, and terracotta under 30, when the groove's edge also turns terracotta so "low" never rests on hue alone. Width glides over 600ms on the tray's ease, so switching critters slides every bar to the new levels. Colour changes over 200ms ease-out.
- **Refilling:** The need a critter is tending gets a deep-leaf, bold label and a pair of rising chevrons beside it, which bob 3px on a 1.6s ease-in-out loop. Every row keeps the chevrons' slot between label and bar, so the bars end flush with the card's inner edge.
- **Semantics:** Each bar is a meter named by its label, reading its percentage plus "running low" and "refilling" when they apply, so no one has to judge a shade.
- **Tasks:** A short timeline: the last task the critter finished, the one in hand, then up to three waiting, with "And N more waiting" under a longer queue. Each row is a 0.7rem dot in the portraits' status colours (sage working, terracotta waiting on someone, pond teal done; an open ring for waiting or unfinished), the title in task type with an ellipsis, and the state in label type: darkened sage for "Working", darkened terracotta for "Needs you", muted otherwise. Finished titles recede to muted text. A waiting task ends in a small round × to take it back; once an agent starts on it, it can't be.
- **Task field:** A 2.25rem rim-white pill pressed into the paper with the Pressed Groove, "Give Name a task…" in muted text, beside a deep-leaf "Queue" pill that is disabled until something is typed. A line under them holds its space: "Added to Name's queue." in muted text, or "That task didn't save. Try again." in darkened terracotta, with the words put back. Focus takes the controls' terracotta outline.
- **Shifts:** Each is when it starts ("Weekdays at 08:00") in muted label type over what the critter does then in task type, wrapped rather than cut since it's there to be checked, with a small round × to remove it and sage hairlines between. Past 13rem, or 22% of a short screen, they scroll.
- **Schedule field:** The task field's line with a deep-leaf "Set" pill. What was just asked sits above it on a dashed slip with 0.75rem corners while the agent works it out; if it couldn't, why not heads the slip in darkened terracotta, and an × puts it away.
- **Free will:** Under the schedule, over a hairline: a bold 0.95rem heading, a muted line saying what the critter does with no work to do, then "AI calls a day" beside a row of outline toggles, Off to 100, with how many it has used today in muted type beneath, in darkened terracotta only if a change didn't save. Its last three choices follow, each its time in muted figures and what it did in ink over its thought in muted italics.
- **Memory:** Its lede says when its agent reads it, or that there's nothing yet. Under it, all the critter remembers, as its agent wrote it, on a 75% warm-paper slip with a hairline and 0.75rem corners that keeps its line breaks and scrolls past 18rem, or 40% of a short screen. At its foot, when it was written in muted label type, or why this person can't change it, beside an outline "Edit" ("Tell it something" when it's empty). Editing swaps the slip for a field the same height, pressed into the paper, with "Cancel" and a deep-leaf "Save"; the line under it turns darkened terracotta if its agent has written since, or a save didn't land.
- **Review prompt:** Above every view, under any question, the earliest finished work nobody has looked over, in a pond-teal panel with 0.75rem corners: "Name finished" (or "Name didn't finish") in bold darkened teal with "N more to look over" muted beside it, the task's title in bold, then its agent's own words on a 75% warm-paper slip that keeps their line breaks and scrolls past 7.5rem. The keepsakes the task left follow, as on the flower card. Under them sit a deep-leaf "Looks good" and an outline "Send back" ("Let it go" and "Try again" for work that stopped short). Sending back opens a field, "What's left to do?", with "Send back" disabled until something is typed, and "Cancel". It is teal, never terracotta, since the agent is not waiting on anyone: the work is.

### Piece Card

- **Character:** A piece of furniture clicked in Live mode, popped up in the critter card's place with the same paper shell, and drawn a little like the thing itself: what the meadow is too small to read, written out in full on the piece's own face, with its shop tag tied on below. Skeuomorphic, but only a little: paper, cork, wood and brass in the meadow's own colours, flat with soft shadows, never photographic.
- **Pop:** It rises 0.8rem and grows from 90% at its lower left, nearest the tray, overshooting to 101.5% before settling, over 380ms on the tray's ease. Each piece pops anew; reduced motion shows it still. It scrolls once taller than the screen allows.
- **Header:** The piece's name in bold body type and deep leaf, with a small ghost × on the right to close it. Escape, changing mode or choosing a critter closes it too.
- **Calendar:** A desk calendar's page on three steel wire rings: the month in bold capitals on a terracotta band, the day at 3.2rem in deep leaf over the weekday, then the hook's label and what's on today on ruled pale-blue lines with a faded terracotta margin rule. The page sits on two paper edges, as a pad does.
- **Letterbox:** The meadow's teal letterbox, round-topped with a dark slot, its terracotta flag raised while letters wait and up to three envelopes, paper and butter, fanned out of the slot. Beside it, "3 letters waiting" in 1.2rem bold ink.
- **Potted plant:** A pale wooden garden stake marked every tenth, pushed into a terracotta pot, with a band of sage up it to the level: butter while the plant wilts, pink-tipped while it flowers, at the meadow plant's own thresholds. It is a meter, read as "86 of 100, flowering". Beside it, the label in muted bold over "86 of 100: Flowering" in 1.2rem bold ink.
- **Kanban board:** A cork board in a 0.45rem wooden frame. Lane and column names sit on strips of masking tape with torn ends; each card is a sticky note in butter, pink or sage, a degree or so askew, pinned at the top with a terracotta pin.
- **Filing cabinet:** The cabinet's open sage drawer, a brass label holder reading "Notes" on its front, and each note a manila folder with its tab at the top left, opening to its text on a paper sheet.
- **Whiteboard:** A white board with a soft sheen in a brushed aluminium frame, the diagrams drawn on it, and three pens (deep leaf, terracotta, pond teal) on the tray beneath.
- **Fridge, freezer and pantry:** The piece opened up, in a 0.5rem shell with 1rem corners: the fridge cream outside and lit pale teal inside, with a warm glow from the top and glass shelves; the freezer frosted pale blue with dashed wire baskets; the pantry warm wood with planked shelves. Each grocery stands on a shelf as a 2.3rem white packet with its glyph, five to a shelf, with a deep-leaf "×3" tag when there's more than one. Beneath, "12 of 30 groceries kept cold." in muted text and an outline "Order groceries" pill into the shop.
- **Hooks:** Any other hook is a slip with a sage hairline border and 0.9rem corners: a plug glyph and the hook's label in bold deep leaf, then what it shows in 1.05rem ink. A hook not wired yet is a dashed slip on the bare paper, saying what it's for in place of a value. Under a slip or a face, how the agent wired it and who keeps it ("Wired by Pip, looked up again every hour") in muted 0.85rem.
- **Asking:** Outline "Ask Name" pills, one for each critter with an agent, queue that critter the task to wire the hook up. Once a critter has it in hand, it says "Name is on it." in darkened sage instead. A muted line under the face says that wiring and looking up are tasks for the critter's agent, or that only a critter with an agent can do it.
- **Fish tank and terrarium:** The tank looked into, drawn in SVG on a warm paper mat with 1rem corners: a bowl or a steel-rimmed tank of pale aqua water (#bfe6ec) with whatever is planted, sand, a castle or coral and a treasure chest, bubbles rising and pastel fish swimming back and forth, turning at each end; or a moss jar under a cork, a glasshouse or a lidded vivarium of ferns and moss on dark soil, with a ladybird, a snail or a gecko about. How it's kept shows: water clouds (#cfdcb6) then murks green (#9fae78) with algae on the glass, hungry fish hang at the surface, flakes drift down just after feeding; plants yellow (#a8b56c) then brown (#c4ac77) and droop, the snail keeps to its shell and the gecko lies low, droplets run down the glass just after misting; and glass nobody wipes smudges. Beneath, a row per care, as the need meters are: its label ("Fed", "Water", "Damp", "Glass"), a meter, its word ("Peckish", "Murky", "Dewy") and an outline pill to do it ("Feed the fish", "Clean the tank", "Mist the plants", "Wipe the glass"); a neglected care's groove takes a terracotta outline, so it never rests on hue alone. A muted line says "Fed just now: the fish are tucking in." after feeding. Reduced motion holds everything still.
- **Plants:** Below an aquarium's care rows, "Plants" in bold deep leaf with "2 of 4 spots" muted on its right. What's growing is a white list with a hairline border, a row per plant: its glyph in a pale pond disc, its name, "×2" muted when there are more, and an outline "Take out" pill. What's at home is the same list on a dashed border, "3 at home" muted and an outline "Plant" pill, which rests once the tank is full. A muted line under them says why nothing can be planted ("No plants at home: the pet shop sells them.", "It's full: take a plant out to make room."), beside an outline "Buy plants" pill into the pet shop. In the drawing above, the plants grow where they would in the meadow: eelgrass ribbons, hornwort and red ludwigia along the back, an Amazon sword and a Java fern on driftwood in the middle, moss balls at the front and a lily pad with a pink flower on the surface; those rooted in the water sway, and hold still for reduced motion.
- **Sending:** A piece a critter can be sent to (a television, pool table, fish tank, bed, shower or fridge) has its errands above the tag. Who goes is a pill track of critters' names, as Buy's aisles are, the one picked last pressed in deep leaf; a household of one has no track. Under it, an outline pill for each thing to do there ("Watch", "Look", "Play", "Swim", "Prepare food"), as the larder's button is, filling deep leaf on hover. A muted line says what's happened: "Pip comes over once it's free.", "Pip is on the way.", "Pip will come once its agent finishes this task.", "Pip is here now.", or, turned down, "Pip couldn't be sent. Try again?" The pills rest while a send is on its way.
- **Shop tag:** Every piece hangs a tag of warm card stock with a notched end, a brass eyelet and a loop of twine. On it, the piece's glyph stamped in a worn deep-leaf ring, tilted 6°, beside its blurb, then a ledger read across dotted leaders: **Good for** (what critters do there, such as "a nap, when a critter's tired"), **Room for** and **Here now** (who's in it, or "Nobody") for a piece with seats, and **Worth** (its price, all back if it's put away) or, for a treasure, **Found with**. A piece with nothing else to show is all tag; one with a face wears a smaller tag below it.
- **In the meadow:** The piece wears a thin deep-leaf ring on the ground round it, like the build marker's, while its card is open.

### Pause and Play

- **Character:** The crib's only time control. Pausing holds every critter's needs still for everyone in the crib; there's no faster speed, since nothing makes an agent work faster, and no time to read, since the time is the owner's own.
- **Track:** A field-cream pill with a 1.5px ink edge and 2px padding, under the crib's name.
- **Items:** 2rem round pause and play toggles in muted text, each with a tooltip; hover and pressed follow the Deep-Leaf Press Rule.

### Recentre Button

- **Shape:** A 2.75rem round button in warm paper with a 1.5px ink edge and the recentre glyph.
- **Hover:** Pale cream. **Focus:** the shared terracotta outline. **Tooltip:** "Recentre camera".

### Groceries Button

- **Shape:** The recentre button's round paper shape beside it, with a basket glyph. It opens the grocery shop. **Tooltip:** "Order groceries".

### Pet Shop Button

- **Shape:** The same round paper shape beside the basket, with a paw glyph. It opens the pet shop; one shop is open at a time. **Tooltip:** "Visit the pet shop".

### Options Button

- **Shape:** The recentre button's round paper shape beside it, with the sliders glyph.
- **Open:** Stays pale cream while its dialog is open. **Tooltip:** "Options".

### Options Dialog

- **Character:** A second paper tray, opened over the meadow for settings.
- **Shape:** The tray's 1.4rem corners, 2px ink edge and Stage Lift; up to 52rem wide and 40rem tall. The meadow behind it dims under a light wash of the sea's dark blue (`rgb(22 44 56 / 30%)`), never a black scrim.
- **Header:** "Options" in title type and deep leaf, with a round ghost close button.
- **Rail:** Plugins, Crib, Account, LLM Models, Appearance and Privacy tabs down the left, each a glyph and a body-size label, divided from the page by a sage hairline. Hover and selection follow the Deep-Leaf Press Rule. At 640px and below the rail keeps only its glyphs.
- **Pages:** A name-size heading in deep leaf and a lede in muted text. Pages that aren't built yet say what will live there and carry a "Not ready yet" badge inside a dashed empty card, the way unready modes speak in the status line.
- **Crib page:** "Where it runs" offers On your computers and On Cribbit's servers as two choice rows in dashed hairline cards, each a bold name over a muted note. The chosen row follows the Deep-Leaf Press Rule; hosting carries a "Not ready yet" badge until subscriptions exist, and a player who isn't the owner is told only the owner can change it. "Running now" lists each critter in bold deep leaf beside where it runs, in muted text, in one dashed card divided by hairlines.

### Brief Dialog

- **Character:** Who a critter is, in its person's words. The Options dialog's paper tray, 36rem wide, holding one form.
- **On the card:** One muted line of the prompt, cut with an ellipsis, beside an outline pill: Describe, Edit, or Read for someone who can't change it.
- **Prompt:** A tall field pressed into the paper as the task field is, with 1rem corners since it holds a page.
- **Workstations:** Two choice rows, as on the Crib page, following the Deep-Leaf Press Rule, the writing desk first.
- **Actions:** Save in deep leaf on the right, with a ghost Clear beside it once there's something stored. A save that fails keeps the draft and says so in darkened terracotta (#84483f).

### Grocery Shop

- **Character:** Ordering groceries online, for now: the crib's own web shop, Mossbell Market, on a tablet over the meadow. Skeuomorphic as the piece card is, but only a little.
- **Tablet:** Up to 62rem by 42rem, a 0.85rem soft deep-leaf bezel (#5a6f61 to #3f5046) with 2.2rem corners, a small camera dot in its top edge, and a bright screen (#fffdf6) inside with 1.45rem corners. The meadow dims behind it under the wash every dialog has.
- **Awning:** A scalloped sage and cream striped awning along the top of the screen, over "Mossbell Market" in bold deep leaf at 1.55rem and "Fresh to your door, paid in acorns" muted beneath; a ghost × to close.
- **Aisles:** Fruit & veg, Dairy & eggs, Meat & fish, Bakery, Cupboard and Frozen as the buy palette's field-cream pill switch.
- **Shelves:** White product cards with 1rem corners in a grid, each a 3.4rem pastel disc for the grocery's glyph (tinted by aisle: sage, sky, pink, butter, wood, frost), its name in bold deep leaf, its pack muted ("a punnet"), a butter price tag tied on at 6° in the corner with the acorn and the price, and "3 at home" in sage when the crib has some. "Add" is an outline pill that turns into a − count + stepper on field cream.
- **Basket:** A till receipt beside the shelves, tilted 0.4°, with a torn zig-zag foot: a line per grocery ("2 × Carrots" and what it comes to), dotted rules, the total in bold deep leaf against the acorns in the purse, then a small meter each for the fridge, freezer and pantry, sage filling up to what they'd hold with the basket put away, terracotta when it won't fit, "none yet" when the crib has none. Why it can't go through yet reads in darkened terracotta (#84483f). Check out is a full-width deep-leaf pill; once delivered, a deep-leaf line says what went where.
- **Small screens:** At 720px and below the receipt goes under the shelves.
- **Other shops:** Every shop is this tablet (`LifeHud/Shop`), with its own name, tagline, awning colour and aisle tints, so they read as shops in the same town.

### Pet Shop

- **Character:** The grocery shop's tablet, as Pondweed & Paws: "For the creatures in your crib, paid in acorns" under its name. Cats, dogs and other pets will get aisles of their own.
- **Awning:** Pond teal (#7dbcc5) and cream stripes, in place of the market's sage.
- **Shelves:** One aisle for now, Aquatic plants, its glyph discs pale pond (#d9eeec): eelgrass, hornwort, red ludwigia, Amazon sword, Java fern, a moss ball and a water lily, each in its line glyph, with its pack ("a bunch", "on driftwood", "a pad and a bud").
- **Basket:** The same till receipt, without the room meters: a plant needs no room until it's planted. Short of acorns reads in darkened terracotta; once paid, a deep-leaf line says "Brought home 3 plants: plant them from an aquarium's card." With no aquarium in the crib, a muted note above the receipt says where to get one.

### Sign-in Page

- **Character:** The first thing anyone sees. The meadow lies still behind it, without the tray, under the Options dialog's light wash.
- **Card:** One paper card centred over it, up to 26rem wide, built like the tray (1.4rem corners, 2px ink edge, Stage Lift), rising 0.5rem into place over 320ms.
- **Content:** "Cribbit" at 2.4rem in bold deep leaf, a one-line lede in muted text, then "Continue with Google" as a deep-leaf pill. A status line under it holds its space, so a message never shifts the card: muted while the Google window is open, darkened terracotta (#84483f) when signing in fails. Closing the Google window is not a failure and says nothing.
- **Checking:** While a returning visitor's session is restored, only the meadow and a small paper "Opening the meadow…" pill show, so the card never flashes up for someone already signed in.
- **Opening the crib:** Once signed in, the same still meadow and pill read "Opening your crib…" until Firestore reports the crib, then the stage takes over. A crib that can't be opened says so in the pill and asks for a refresh; an empty one says nobody lives there yet.
- **Account page:** Inside the Options dialog, Account shows the signed-in photo (or the account glyph) in a rimmed circle, the name in name type and an outline "Sign out" button, in a dashed hairline card.

### Mode Tiles

- **Shape:** 3.6rem squares with 1rem corners, a 1.4rem glyph above a 0.85rem label (Live, Build, Buy); 2.5rem-tall pills with the glyph beside the label on the compact tray.
- **States:** Hover pale cream with deep-leaf content; pressed deep leaf with warm-paper content.

### Build Palette

- **Character:** The build tools, raised out of the tray only while Build is the mode.
- **Shape:** A small paper tray 1rem above the main one, over its right end (centred on the compact tray): 1.1rem corners, the 2px ink edge and Stage Lift. It rises 0.5rem into place over 320ms.
- **Tools:** Wall, Door, Window and Remove as 3.6rem mode tiles with the same hover and pressed states. The status line carries the active tool's hint, or what the pointer is on: a fitting that pressing would slide or take out, or a wall with no room for one.

### Buy Palette

- **Character:** The catalogue, raised out of the tray only while Buy is the mode, in the same small paper tray as the build palette.
- **Aisles:** Work, Home, Kitchen, Bathroom, Play, Tanks, Garden and Treasures as a pill switch on the pause and play toggle's field-cream track, one aisle of the catalogue showing at a time so the palette stays narrow.
- **Header:** The aisle switch, with "Each task done earns 10 acorns" in the muted label size at the row's far end, said once where acorns are spent. In Treasures it says "Work done and work looked over turn up treasures" instead.
- **Pieces:** 4.6rem by 5.4rem tiles with a 1.4rem glyph above the name, which may wrap to two lines, and the price under it: a 0.95rem acorn and the figure in bold tabular numerals. They take the build tiles' hover and pressed states and a tooltip saying what the piece is for. A piece the crib can't pay for yet is quietened to muted text at 60% opacity, never greyed out or marked in terracotta, and can still be picked up. Pressing the piece in hand again puts it back.
- **Treasures:** The same tiles, with no price. A treasure found says "Found" in bold deep leaf, one already out says "Out", and one not found yet shows how far the crib has got, "7/10" in the price's bold tabular figures, quietened as an unaffordable piece is. Its tooltip says what turns it up ("Turns up with 10 tasks done"), and picking one up, the status line says what's left ("3 to go"), or that it's already out.
- **In hand:** Outline Turn and Put away buttons (Put back for a new piece) at the palette's foot; Put away carries the refund, an acorn and "+30", except for a treasure, which goes back on its shelf for nothing. The status line says what to do next (click to put it down, R to turn, Delete to put it away) or why the piece won't go: the acorns it still needs, off the lot, which of the meadow's own things is in the way ("The pond is in the way"), across a wall, or on another piece.

### Purse

- **Character:** The crib's acorns as a small paper tally beside pause and play, in the same 1px hairline and warm paper, so the two read as one row.
- **Shape:** A 2.1rem-tall pill: the acorn glyph at 1.15rem, then the count in bold deep leaf, tabular numerals.
- **Rise:** When the count goes up, "+10" in deep leaf at the label size floats up off the pill's right end and fades over 1.6s. Under reduced motion it only fades. A fall shows nothing extra.

### Flower Card

- **Character:** A flower clicked in the garden, raised in the critter card's place with the piece card's shell and header: the work it blooms for, and what that work left in the world.
- **Header and lede:** The task's title in bold deep leaf, wrapping rather than cut short, with the ghost ×; then "Name finished it today" (or "yesterday", "3 days ago") in the muted lede.
- **Keepsakes:** Each is a slip like a hook's: its title in 1.05rem ink, then for one on the web an underlined deep-leaf "Open on site" link that opens a new tab, or for a file its full path in small muted monospace beside an outline "Copy" pill, which says "Copied" once it has. With none, a muted line says the critter left no keepsake for it.

### Speech Bubbles

- **Character:** What two critters' agents say to each other on the bench, as rounded paper bubbles over their heads, like a comic's: on the page rather than in the scene, so the words read at any zoom, and never in the way of a click.
- **Look:** Warm paper (#fff9e8) with a 1.5px ink edge, a 1rem radius, a soft shadow and a small tail pointing down at whoever is speaking; the line in 0.85rem Kalam ink, up to 15rem wide and wrapping. Each new line pops up from its tail.
- **Thinking:** Whoever's agent is thinking of the next line has a small bubble of muted dots that breathe.
- **Side by side:** Two bubbles over heads close together lean apart, the left one left, each tail near its inner corner, so neither covers the other.
- **Asking a neighbour:** A critter that has walked over to another's desk holds its question in the same bubble while the other's dots breathe, then the answer takes their place for fifteen seconds. Both are cut to about 160 characters, and the critters' cards hold the whole of them in a muted hairline card: nothing in it waits on you, so it carries no terracotta.
- **Own thoughts:** A critter setting off to do something it chose thinks of why for twelve seconds, in the same bubble made quieter: a dashed edge, muted italics, and a small round dot in place of the tail, since nobody is being spoken to.
- **Table talk:** Critters sat at the same dining table chat over their meal in the same bubbles, one line at a time, each up for five seconds: small talk ("Could you pass the salt?", "How did your task go?") or a word on what they're eating ("Mmm, pancakes!"). A critter in an agents' chat says that instead.

### Camera

- **Character:** A model you turn in your hands, as Townscaper's is: a long 36° lens, and a view that follows where it's sent a little behind, settling in about a quarter of a second. With reduced motion it goes straight there.
- **Opening view:** 25 units off and 41° over the horizon, close enough to count bricks, with the household in the middle. A tall, narrow screen stands further off.
- **Turning:** Dragging the main button, or one finger, turns the view and tilts it, from nearly down on the quay to nearly overhead. While the main button is busy building or placing a piece, the middle one turns instead.
- **Sliding:** Dragging the right button, or two fingers, takes hold of the ground, which stays under the pointer. The view never looks off the island.
- **Zooming:** Scrolling or pinching goes from one critter filling the screen to the whole island with sea round it.
- **Pressing:** A critter, pet, piece or flower answers when the button comes up where it went down, so a drag can start on one.

### Island in the Scene

- **Ink:** Every edge in the scene has a fine dark-blue line, faint where faces crease and strong where one thing stands before another. One pass over the finished picture draws it, so nothing is outlined by hand, and it's a pixel wide near or far.
- **Wash:** The same pass leans shade to blue and light to warm, darkens the corners of the picture and lays a trace of paper grain.
- **Quay:** The island stands on courses of blue-grey stone, darker and wider at the waterline, with a red band under a path of uneven paving and an iron railing round its edge. A few gulls sit about.
- **Sea:** Pale shallows and a rim of foam against the stone, one slow ripple outside them, and the island mirrored in it. Reduced motion holds it still.
- **Hills:** Stacks of small lawns behind wandering walls of pale brick, with clipped shrubs on them.
- **Trees:** Round clipped crowns of three clumps, in greens from lime to bottle.
- **On a slow computer:** The picture gives up its smoothed edges first, then its reflections and some sharpness, and keeps its colours, ink and patterns. The interface over it stays sharp.
- **Detail by distance:** Bricks and paving vary in shade from one to the next. Their joints, and the tufts in the grass, fade out as the camera draws back, so the island never turns to noise.

### Daylight in the Scene

- **Character:** The real time of day where the crib's owner is, the same for every player: a friend abroad visits by the owner's moonlight. Nothing else tells the time.
- **Hours:** A moonlit blue night until about 4:45, a lavender first light at 5:45, peach dawn at 6:45, the clear teal day from 8 until 5, golden light at 6:30, a rosy dusk at 7:30, periwinkle twilight at 8:30, and night again from 9:30. Each eases into the next, looked at again every minute. The hours stay the same all year.
- **Light:** The sun stands where it always does, so shadows never swing; only its colour and strength change. Light only leans warm or cool, never strongly tinted, since a strong tint muddies the greens: at night a pale periwinkle fill and a dim blue moon keep every critter readable.
- **Sea and sky:** The sea carries most of the hour's colour: teal by day, grey-green at dawn, slate blue under a rosy dusk, and deep blue (#23506f) at night. It fades into a haze of the sky's own colour before it ends. Tilt the view down and the sky shows: the haze paling as it climbs, with faint banks of cloud.

### Garden in the Scene

- **Bed:** A raised bed beyond the work yard, which the meadow keeps clear of building: warm soil (#a8835f) boxed in by four boards of the furniture's wood.
- **Flowers:** Each task done in the last week blooms there, drawn as the meadow's own flowers are: a sage stem and a round head in pink, butter, lilac or teal. A flower whose agent left a keepsake carries a small paper tag on a dark-wood stake beside it. The chosen flower stands in a deep-leaf ring.

### Furniture in the Scene

- **Look:** Cel-shaded, low-poly pieces in the meadow's own colours, front facing the way they're turned: a wooden bookshelf of butter, sage, lilac, teal and terracotta books; a sage filing cabinet; a workbench with a terracotta toolbox and a lamp; a teal letterbox with a terracotta flag; a calendar on a wooden stand, its paper page under a terracotta band with the month, the day large in deep leaf and what's on beneath; a low bed with a lilac blanket and butter pillow; a round snack table with berries; a pink armchair; a white tub of teal water with bubbles; a terracotta toy chest with a ball and a block; a low tea table with a pink teapot; a butter beanbag; a leafy potted plant; and a round lilac rug with a paper ring.
- **Treasures:** Smaller garden ornaments, in stone (#d3ccbc, darker #aaa190), brass (#d6a94e) and the meadow's own colours: a terracotta watering can with a deep leaf rose and handle, so it stands out on the grass; a gnome in a teal coat and pink pointed hat with a paper beard; a six-sided stone sundial with a brass gnomon and a ring of hours; a brass spyglass on a wooden tripod, tilted up; a stone bird bath of teal water with a butter bird on its rim; and a stone lantern whose light box glows warm (#ffcf6b). Critters walk round them and nothing uses them.
- **Placing:** Pieces stand anywhere on the meadow but its fixtures, square to it, a quarter turn at a time, lining up on a quarter-unit grid. They sit on any floor, so a rug indoors shows. The piece in hand is a ghost in build mode's tones: sage where it fits and terracotta where it doesn't. A piece picked up to move leaves its spot until it's put down.
- **Walking round:** Critters walk round solid pieces, into a bed or armchair from the front, and straight over a rug or beanbag.
- **Hooks:** Some pieces show what an agent wired them up to. The calendar writes what's on today under the day in Kalam (sage "Nothing wired up" until it's wired); the letterbox keeps its flag up while letters wait, up to three poking out of its mouth in paper and butter; the potted plant flowers in pink and butter at 80 and over, and wilts below 40, its leaves drooping butter and wood.
- **In use:** Critters use what the household builds before anything in the yard: they stand in front of a work piece or a toy chest, sit round a snack or tea table, and climb up into a bed, armchair or beanbag, one to a seat. A work piece shows its sign of use as a yard station does. A seat against a wall or another piece goes unused, and so does a bed or armchair with no room in front to get in. Resting and waiting critters keep off ground a piece covers.
- **Cooking:** A critter making a meal goes from piece to piece: it reaches into the fridge and looks along the shelves (fetch), chops quickly or stirs at the counter, mixer and hob, leans over the counter to plate up, takes bites at the table, and scrubs at the sink. Between steps it carries what the last left it, small and low-poly in front of its middle: a paper bag with a leek and a carrot, a cream mixing bowl of butter batter, a terracotta pan, a white plate with a teal rim and its meal, then the same plate smudged. It puts it down once it's there.
- **Washing:** A grubby critter steps into a corner shower (porcelain tray, mint tiles with sage grout, a glass screen that mists over, the water a pale teal cone from a round head) or sits in a porcelain slipper bath on brass feet, sunk to its middle in the water under heaped foam with a butter rubber duck. Pastel soap bubbles (white, blush, lilac, mint and cream) float up off it and pop, soft white steam puffs rise and fade, and in the shower thin streaks of water fall from the head. A frosted oval blurs it while it's in the water: the meadow behind blurs and shows faintly through a soft white-to-blush haze with feathered edges, over its body and not its face, fading in as it steps in. It dries off at a wooden towel rail with a pink towel over its head, the rail one towel short, then brushes its teeth at a pedestal basin under a round wood-framed mirror, a sage toothbrush at its mouth and froth bubbling off it. A grubby critter trails three wavy green-grey wisps of stink with a fly circling its head; one fresh from a wash twinkles with butter sparkles. Reduced motion holds the bubbles, steam and wisps still and drops the blur's fade.
- **Playing:** The play aisle's pieces. A television on a low wooden cabinet with dark wood doors, its screen a dark slate (#2f3b38) in a steel bezel until someone watches, when a cartoon comes on: a sun bouncing over sage hills, a paper cloud drifting by, under a sky that turns from morning blue to noon, sunset peach and dusk lilac. Its watchers sit back on a sage sofa (#7fa38a, lighter cushions #a9c7a2, a butter pillow) facing it, giggling now and then, or on the floor in front of it. A pool table of felt green baize (#4f9468) with deeper rails (#3d7a55) on four wooden legs, six dark pockets and seven pastel balls racked at one end, which roll about and bounce off the cushions shot after shot while critters play, each critter leaning low over the table with a wooden cue, then straightening to watch. A swimming pool sunk into the lawn: pool-blue water (#7ccbd9) in a porcelain edge with a pale tile line, a brass ladder over the back and a pink and white float ring; swimmers step in over the front edge and sink to their shoulders, bobbing as they paddle, with thin white rings of ripples spreading out round them and drops flung up now and then, in the pool and in the pond alike. Reduced motion holds the cartoon, the balls and the ripples still.
- **Tanks:** The tanks aisle's pieces, each on a wooden cabinet or a little three-legged table so the glass is at a critter's eye level, open-topped inside a dark steel frame (#76837f) so the camera looks in. A fishbowl with a goldfish (#f39a4c); a fish tank of little neon, pink and butter fish with an air stone and a stone castle; a long aquarium with coral, a treasure chest and a shoal; a moss jar under a cork with a toadstool and a ladybird circling the moss; a glasshouse terrarium with a gable roof and a brass ridge, ferns, moss and a snail on its rounds; and a vivarium with a branch, a pool and a gecko (#9cc46a) climbing it under a lamp hood. Fish swim back and forth at their own heights, tails wagging, and come to the front glass while a critter watches; the critter stands nose to the glass, its head following them, with a hop now and then. How each is kept shows as on its card: water tinted clear blue (#6cc0d6), cloudy or murky green with algae, hungry fish at the surface, flakes falling after feeding, plants yellowing and drooping, droplets after misting and smudged glass. Whatever's planted grows in the bowl or on the tank's floor, in the same places as on its card: eelgrass ribbons (#6fa86a), hornwort whorls (#5d8f4e) and red ludwigia (#d0705e) along the back, an Amazon sword's broad leaves (#79b65f) and a Java fern (#4f7d4a) on driftwood (#8b6a4a) in the middle, moss balls (#5f8f45) at the front, and lily pads (#79ad5e) with pink flowers (#f4b6c2) floating at the top. Reduced motion holds the fish, flakes, bubbles, plants and creatures still.

### Build Mode in the Scene

- **Lot:** The whole meadow, as a pale warm-paper pad out to its edges with a fine deep-leaf outline, shown only while building or buying. What the meadow keeps for itself (the work yard, the break spots, the garden bed, the pond, the hills and the trees) is ringed with a dashed deep-leaf line at 60%: a wall drawn into one stops at its edge, and the status line says "Walls stop at the pond". There is no grid: walls go wherever they are drawn. The stage cursor becomes a crosshair and a deep-leaf ring marks where a wall would start or end, filled with a dot when it would join a wall or joint.
- **Walls:** Drawn by hand and smoothed: roughly straight drags come out straight, curves stay smooth curves, and sharp turns become crisp corners. Brick, with every wall that joins up painted as one house, in one of nine paints: sea blue (#4fb8c4), butter (#f4d35e), chalk (#eae3d6), red (#e4545a), cornflower (#6f8fe0), apricot (#f3925b), jade (#3fb98f), plum (#c0567d) or blush (#f0b8a0). A house keeps its paint as it grows. Each stands on a grey stone footing under a pale coping, with round posts at its joints, plank doors, and windows of blue glass behind white frames. Walls cast shadows but don't receive them.
- **Rooms:** Any area closed in by walls gets a warm board floor (#dcb27c), so indoors reads apart from the meadow in every mode.
- **Ghosts:** Pending changes are flat, see-through ghosts: sage at 75% for what will be built, terracotta for what will come down or cannot fit. A fitting with no room stands proud of the wall rather than cutting it.

### Critters in the Scene

- **Character:** The household as the same characters as their portraits: low-poly, toon-shaded figures in each portrait's colours, with flat dark eyes and pink cheeks. They are drawn in every mode.
- **Where they go:** Status, what its agent is doing and the real clock decide it, the same for every player. A working critter stands at its own desk in the work yard behind the garden, which the meadow keeps clear of building, or at a piece its agent's step calls for: one the household built if there's a seat free, or else the yard's station. A critter that needs you comes to the front of the garden, facing the viewer and clear of the critter card, and waiting critters line up shoulder to shoulder there, in staggered rows when there are many, those bringing work to look over behind those that need you. A done critter wanders the lawn between the garden and the hills, sitting a while (30s) in each of its own spots, so two never share one. A critter on a break goes to a built piece for its need, or else the need's own place, unless it needs you.
- **Desks:** A plain wooden desk (#d4a47c top, #a97c5a legs) per critter, with a sage-grey laptop open towards it, or, for a critter at a writing desk, an open cream notebook (#fff9e8) in a terracotta cover with a butter pencil across it and a small butter-shaded lamp, a pink mug, and a stack of paper for each of its tasks still waiting (up to 8 sheets, alternating #fff9e8 and #f6eedb, each a little askew).
- **Task board:** A cork board (#c99a6e on #a97c5a posts) at the yard's far end, behind the garden, with a warm-paper card pinned up in terracotta for each task waiting anywhere in the crib, up to nine.
- **Out-tray:** A round wooden table in front of the desks with a sage tray (#86b57f) holding a stack of paper for the household's finished work.
- **Stations:** Where a working critter goes for what its agent is doing: the catalogue's own work pieces, facing the viewer with the critter on the near side, so you see both. Along the yard's far side: the bookshelf, one book pulled out while someone reads; the filing cabinet (#9fb59a, drawers #c3d4bc), whose top drawer slides out full of paper while someone searches; and the workbench, whose lamp glows warm (#ffcf6b) while someone runs a command. Behind the task board, the letterbox, whose flag goes up, with a letter in its mouth, while someone fetches from the web. Each takes three at once.
- **Break spots:** One place for each need around the edge of the garden, taken seat by seat: a wooden picnic table with a bowl of terracotta berries in the back corner (hunger), lilac nap mats with warm-paper pillows below the hill (energy), three butterflies in butter, lilac and paper looping over the flower bed (fun), a wooden bench to gather in front of (social), the pond's near edge (hygiene), and plump butter and pink cushions beside the mats (comfort).
- **Calls on the way:** A critter whose task ends walks to the out-tray and hands it in, hopping twice if it went well and hanging its head if it failed; one starting a task takes its card down from the board (a hop and a reach) before settling at its desk. Both together go in that order. They are moments seen as the queue moves, not stored, and a critter hurrying to you drops them.
- **Walking:** An unhurried amble of 1.6 units a second, in small hops, around walls, the desks, the board and the tray, turning the short way round. A critter starts out standing where it belongs when the meadow opens, rather than walking there. Critters passing within a unit of each other nod hello, at most every 5s.
- **At a station:** A critter reads with small turns of the page, rummages with its head down in the drawer, hammers at the bench, and bobs up on its toes to post. While its agent thinks it stays at its desk, looking up and slowly about, or ponders in a built armchair.
- **On a break:** A critter munches at the table, curls up breathing slowly on a mat, hops and spins after the butterflies, turns and bobs as it chats, wiggles and hops at the pond, and settles squashed into a cushion.
- **Small moments:** A working critter patters at its desk, and every 10s glances one way, stretches, then glances the other way, each critter on its own beat. One that needs you hops every 1.8s to catch your eye. A done one sits still and looks about every 9s. Point at any critter that has arrived and it turns to look at you.
- **Needs-you dot:** The tray's blocked dot floats over the head of a critter waiting on you: terracotta in a warm-paper ring, breathing its 22% halo on the tray's 2.4s loop, drawn flat and over everything so nothing hides it.
- **Work to look over:** A done critter whose finished work nobody has looked over comes to the front of the garden too, behind every critter that needs you, with the same dot in pond teal, which keeps still: it is waiting with something, not on anything.
- **Reduced motion:** Critters move straight to their spot, skip their calls on the way, keep still and stop wandering, the butterflies hold still, and the dot doesn't breathe.

### Tooltips

- **Style:** The shadcn tooltip through the theme mapping: a Reading Green fill with Field Cream text at the label size, 1.5rem corners, and a small arrow, opening after 250ms.

### Focus

- **Controls:** A solid 3px terracotta outline at a 3px offset on every button, toggle and tab, replacing shadcn's soft ring.
- **Stage:** The same outline inset at -6px.

## Do's and Don'ts

### Do:

- **Do** let the island and its sea fill the viewport edge to edge.
- **Do** give anything new in the scene a flat, strong colour and let the ink pass outline it; use a pattern (brick, paving, planks) only on something built.
- **Do** keep interface surfaces on warm paper with an ink edge when they sit over the 3D scene.
- **Do** use Kalam for every piece of interface text, bold for names and titles, never below 0.85rem.
- **Do** fill pressed toggles with deep leaf and warm-paper content, and hover with pale cream.
- **Do** draw new glyphs on the shared 24px, 1.8-stroke, round-cap recipe.
- **Do** label sample or synthetic data plainly where it shows, as the sample critters' task list does.
- **Do** keep motion small and eased: 320ms `cubic-bezier(0.16, 1, 0.3, 1)` for lifts, 200ms ease-out for colour changes, and cut everything to about 0.01ms under `prefers-reduced-motion`, when critters in the scene move straight to their spot rather than walk.

### Don't:

- **Don't** introduce hard offset shadows, or black: ink is the sea's dark blue.
- **Don't** use a sharp, formal sans-serif as the brand typeface.
- **Don't** use terracotta for broad fills, terrain, or anything other than focus, the blocked cue and a need running low.
- **Don't** use emoji or assets from an existing game for portraits or icons; critters are authored SVG.
- **Don't** mix icon kits or stroke weights alongside the 1.8-stroke family.
- **Don't** draw outlines on models by hand, or stitch a second frame inside a container's ink edge.
