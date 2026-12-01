---
name: Mossbell Meadow
description: A pastel, cel-shaded isometric meadow with softly hand-drawn interface cues.
colors:
  paper: "#f4f0dc"
  warm-surface: "#fff9e8"
  badge-paper: "#fffae9"
  sky: "#d7e9e9"
  meadow: "#98c28d"
  sage: "#7d9d7c"
  deep-leaf: "#46604e"
  text: "#475f54"
  muted-text: "#647669"
  badge-text: "#596c59"
  terracotta: "#b4756b"
typography:
  display:
    fontFamily: "Kalam, Trebuchet MS, sans-serif"
    fontSize: "clamp(2.35rem, 4vw, 3.5rem)"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.035em"
  body:
    fontFamily: "Kalam, Trebuchet MS, sans-serif"
    fontSize: "clamp(1.05rem, 1.8vw, 1.25rem)"
    fontWeight: 400
    lineHeight: 1.25
  label:
    fontFamily: "Kalam, Trebuchet MS, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.3
  small:
    fontFamily: "Kalam, Trebuchet MS, sans-serif"
    fontSize: "0.85rem"
    fontWeight: 400
    lineHeight: 1.2
rounded:
  pill: "999px"
  md: "0.8rem"
  stage: "2rem"
  stage-mobile: "1.5rem"
  small: "0.35rem"
spacing:
  xs: "0.35rem"
  sm: "0.75rem"
  md: "1rem"
  lg: "1.5rem"
  xl: "2rem"
components:
  button-reset:
    backgroundColor: "{colors.warm-surface}"
    textColor: "{colors.muted-text}"
    rounded: "{rounded.md}"
    padding: "0.45rem 0.85rem"
  button-reset-hover:
    backgroundColor: "#f0efd4"
    textColor: "{colors.muted-text}"
    rounded: "{rounded.md}"
    padding: "0.45rem 0.85rem"
  status-pill:
    backgroundColor: "{colors.warm-surface}"
    textColor: "{colors.muted-text}"
    rounded: "{rounded.pill}"
    padding: "0.45rem 1rem"
  field-badge:
    backgroundColor: "{colors.badge-paper}"
    textColor: "{colors.badge-text}"
    rounded: "{rounded.pill}"
    padding: "0.5rem 1rem"
  edge-cue:
    backgroundColor: "rgb(255 249 232 / 88%)"
    textColor: "#607d66"
    rounded: "{rounded.pill}"
    size: "2.25rem"
---

# Design System: Mossbell Meadow

## Overview

**Creative North Star: "The Pocket Meadow"**

The system is a quiet, miniature world framed as an inviting field notebook. Pastel terrain carries the visual weight, while warm paper surfaces, handwritten type, dashed contouring, and compact friendly labels keep the scene legible. The interface should feel like a tiny illustrative instrument placed around the landscape, not a conventional software shell.

The page is calm and low-density: generous outer air, one dominant framed scene, and two restrained text bands. Motion cues stay in small UI moments; the isometric terrain is the principal visual event.

**Key Characteristics:**

- Pastel cel-shaded terrain and softly stepped 3D forms
- Warm paper panels over a pale meadow-green world
- Hand-drawn Kalam lettering with restrained letter spacing
- Thin, often dashed borders and generously rounded silhouettes

## Colors

The palette balances cool sky and terrain blues with warm cream, muted green, and small terracotta or floral accents.

### Primary

- **Moss Leaf** (`#98c28d`): The dominant meadow terrain and the base isometric ground.
- **Meadow Sage** (`#7d9d7c`): Accent and selection language, including the root accent color.

### Secondary

- **Meadow Sky** (`#d7e9e9`): Stage surround, canvas background, and fog tone.
- **Field Cream** (`#f4f0dc`): Page ground and quiet outer atmosphere.
- **Warm Paper** (`#fff9e8`): Raised map labels, status, reset control, and kbd surfaces.
- **Badge Cream** (`#fffae9`): The separately shaded provenance badge in the field-note band.

### Tertiary

- **Terracotta Cue** (`#b4756b`): Focus ring and alerting state accent.

### Neutral

- **Deep Leaf Text** (`#46604e`): Display heading and strongest copy.
- **Reading Green** (`#475f54`): Default body text and high-contrast labels.
- **Muted Field Text** (`#647669`): Supporting copy.
- **Faint Line Green** (`#9cad8c`): Dashed badge and contour-adjacent detail.

### Named Rules

**The Terrain-Led Rule.** Keep pastel terrain dominant; interface surfaces are cream or sky so they remain quiet and readable.

**The One-Cue Rule.** Reserve terracotta for focus and interaction feedback, not broad decorative fills.

## Typography

**Display Font:** Kalam 700 (with Trebuchet MS and sans-serif fallbacks)
**Body Font:** Kalam 400 (with Trebuchet MS and sans-serif fallbacks)
**Label Font:** Kalam 400

**Character:** Kalam's slanted, hand-drawn letterforms give the entire POC a friendly field-sketch character. The hierarchy is established through scale and weight rather than switching to a formal editorial or system face.

### Hierarchy

- **Display** (700, clamp(2.35rem, 4vw, 3.5rem), line-height 1, negative tracking): Main page title.
- **Body** (400, clamp(1.05rem, 1.8vw, 1.25rem), line-height 1.25): Introductory field note.
- **Label** (400, 1rem, line-height 1.3): Map notes, reset controls, status, and controls.
- **Small** (400, 0.85rem, line-height 1.2): Keyboard keys and compact mobile labels.

### Named Rules

**The Handwriting-with-Readability Rule.** Hand-drawn character must not displace clear scale: titles are bold and labelled controls remain 0.85rem or larger.

## Layout

The page uses a three-row grid: compact title, flexible terrain stage, and concise control legend. The outer frame is set by `clamp(1rem, 3vw, 2rem)` vertical and `clamp(1rem, 4vw, 3.5rem)` horizontal padding, with a clamp-based vertical and horizontal gap. The main stage and field-note bands share a maximum width of 1400px.

Desktop enforces a 100svh shell where the stage absorbs remaining height. Mobile drops to single-column, 1rem outer padding, 0.9rem gaps, a two-line title arrangement, and a stage height capped at 62svh. The stage remains at least 420px tall on larger layouts.

The observed spacing rhythm uses 0.35rem, 0.75rem, 1rem, 1.5rem, and 2rem steps. At narrow widths, 1rem is the primary frame and 0.15rem is used for tightly stacked footer copy.

### Mobile Edge-Cue Placement

On screens at or below 640px, each four-way edge cue is pulled inward and away from the stage corners: north is 5rem from the top, east is 0.6rem from the right, south is 4.5rem from the bottom, and west is 0.6rem from the left. These offsets keep the cues clear of the reset/map-note controls and the bottom status pill.

## Elevation & Depth

The system is primarily tonal and shadow-light. The only strong elevation is the stage's diffuse ambient shadow, while the scene itself gains depth through orthographic projection, stepped 3D geometry, soft percentage shadows, low-poly forms, and tonal plane variation.

### Shadow Vocabulary

- **Stage Lift** (`0 14px 30px rgb(83 105 93 / 13%)`): Ambient lift beneath the interactive isometric viewport.

### Named Rules

**The Soft-Lift Rule.** Depth comes from diffused shadow and material contrast, not hard offset shadows or high-contrast outlines.

## Shapes

The form language is rounded and organic. The main stage is 2rem-radius on desktop and 1.5rem on mobile, with a nested 1.45rem or 1rem dashed inset contour. Labels and reset controls use 0.8rem corners; their status variant becomes pill-shaped. Keyboard keys are small, 0.35rem-radius cards. Terrain is built from low-poly cones, flattened spheres, cylinders, and toruses with visible cel-like facets.

The only prominent right-angle element is the 3D cottage; UI edges consistently curve or pill.

### Named Rules

**The Nested-Contour Rule.** Large containers may carry a dashed inset border; do not add a competing outer border pattern.

## Components

### Field Stage

- **Character:** The dominant interactive map, rendered in a pale sky canvas.
- **Shape:** 2rem corners desktop and 1.5rem mobile, 2px warm-white outline, and a thin 14px inset dashed contour.
- **State:** Focus uses a 3px terracotta ring with 4px offset.
- **Minimum Height:** 420px desktop; 62svh, capped at 580px, on small screens.

### Reset Button

- **Shape:** Soft 0.8rem rectangle.
- **Color:** Warm paper fill, muted field text, and a 1px sage-line border.
- **Hover:** Shift to pale meadow cream.
- **Focus:** Terracotta 3px ring with 3px offset.
- **Padding:** 0.45rem 0.85rem.

### Field Badge

- **Shape:** Pill, with 1px dashed sage border.
- **Color:** Warm paper fill and badge text.
- **Padding:** 0.5rem 1rem desktop; 0.4rem 0.65rem mobile.

### Status Pill

- **Shape:** Fully pill-shaped.
- **Color:** Warm paper fill, muted field text, and 1px sage-line border.
- **Placement:** Bottom-center, with 1.25rem horizontal and 1.1rem bottom inset.

### Edge Cues

- **Shape:** 2.25rem circular desktop targets, reducing to 2rem on mobile.
- **Color:** 88%-opaque warm paper over the sky canvas, muted green line and arrow.
- **Border:** 1px dashed sage contour.
- **Desktop Placement:** North at 1rem from the top; east at 1rem from the right; south at 3.25rem from the bottom; west at 1rem from the left.
- **Mobile Placement:** North 5rem from the top; east 0.6rem from the right; south 4.5rem from the bottom; west 0.6rem from the left.

### Map Note

- **Shape:** 0.8rem rectangle with a 1px sage-line border.
- **Color:** Warm paper fill and muted field text.
- **Placement:** Top-left above the 3D canvas.

### Keyboard Legend

- **Shape:** 0.35rem square-ish key.
- **Color:** Warm paper fill with a pale sage 1px border.
- **Size:** Minimum 1.4rem by 1.4rem.

## Do's and Don'ts

### Do:

- **Do** let the isometric meadow occupy most of the viewport.
- **Do** keep labels warm-paper-backed when they sit over the 3D scene.
- **Do** use Kalam for interface and title text to preserve the hand-drawn voice.
- **Do** use dashed contours only for calm framing or badge-like utility.
- **Do** preserve the 320px minimum page width and the 62svh mobile stage cap.
- **Do** keep mobile edge cues at 5rem north, 0.6rem east, 4.5rem south, and 0.6rem west from the stage edges.

### Don't:

- **Don't** introduce hard offset shadows or heavy black borders.
- **Don't** use a sharp, formal sans-serif as the default brand typeface.
- **Don't** use terracotta for broad fills or as a primary terrain color.
- **Don't** add gameplay claims or dense control chrome to this illustrative POC.
