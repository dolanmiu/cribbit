---
name: Almanac
description: PunkTown's interface as a printed almanac, navy, white and one ribbon red, laid over a little inked island town in a teal sea.
colors:
  ground: "#f1f4f8"
  surface: "#ffffff"
  ink: "#17233b"
  muted-ink: "#56637c"
  navy: "#1d2f55"
  tint: "#eef2f8"
  hairline: "#e6ebf2"
  border: "#d5dce7"
  field-border: "#b9c4d4"
  focus: "#2b62c4"
  ribbon: "#c8352b"
  good: "#0f6f5a"
  warn: "#875b00"
  bad: "#b52d24"
  series-1: "#2b62c4"
  series-2: "#d1483f"
  series-3: "#16876f"
  series-4: "#a9760a"
  series-5: "#7a4fb0"
  surround: "#3f9196"
typography:
  heading:
    fontFamily: "Libre Franklin Variable, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.35
  body:
    fontFamily: "Libre Franklin Variable, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "Libre Franklin Variable, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.45
rounded:
  inner: "0.28rem"
  control: "0.375rem"
  panel: "0.5625rem"
spacing:
  xs: "0.25rem"
  sm: "0.5rem"
  md: "0.75rem"
  edge: "1rem"
components:
  panel:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
    padding: "0.85rem 1rem 1rem"
  head-band:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.surface}"
    padding: "0.55rem 0.6rem 0.55rem 1rem"
  button-primary:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.surface}"
    rounded: "{rounded.control}"
  button-outline:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
  segment-strip:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.muted-ink}"
    rounded: "{rounded.control}"
    padding: "2px"
  segment-selected:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.inner}"
---

# Design System: Almanac

## Overview

**Creative North Star: "The Household Almanac"**

An almanac is the one book a household keeps to hand: the calendar, the tides, the train times, the accounts, all set in the same plain type so that anything can be looked up at a glance. PunkTown's interface is that book. It shows real calendars, boards, sales and messages, so it's set the way a reference work is: white pages, navy ink, thin rules, aligned figures, and one red ribbon marking today.

It lies over the meadow, which is the opposite of a page: a small solarpunk village built up out of a turquoise sea, in the manner of Oskar Stålberg's Townscaper, with strong flat paint and fine dark-blue ink. The two belong together because they share that ink. The navy of the interface is the blue the village is outlined in. The meadow brings all the charm, so the interface brings none of its own: nothing in it is drawn to look like paper, cork, wood or a toy.

**Key characteristics:**

- A full-bleed inked island, with one white tray at the bottom and one card open over it at a time
- Libre Franklin throughout, with tabular figures wherever numbers line up
- Navy for what's in force and what acts; everything else white, ruled with hairlines
- One ribbon red, only for now
- Square-cornered portraits, thin flat bars and small corners

## Colors

Every colour is a token in `packages/core/src/ui/almanac.css`. A component never names a colour of its own, so the web app, the extension's popup and every view an agent builds change together.

### Roles

- **Surface** and **Ground:** Panels are white. The pale ground sits behind a strip of choices, a basket or a column of cards, to group what's on it.
- **Ink** and **Muted ink:** What's being said, and what's said about it. Muted ink holds 5:1 or more on both surface and ground, so it's safe for text at any size used here.
- **Navy:** The band across anything someone opened, the tray's mode, the main button and a pressed option. It says "this is in force" or "this acts".
- **Tint:** Hover, and the ground of a chosen row or radio card, which also takes a navy edge.
- **Hairline** and **Border:** Rules between rows, and edges round a part set apart from the rest. A field takes the darker **Field border**, so it reads as somewhere to type.
- **Focus:** One solid 2px blue outline at a 2px offset, on every control.
- **Ribbon:** Now. Today on a calendar, the line across the current hour, the next train.
- **Good, Warn, Bad:** How something stands: a need, a stock level, a late train, a failed save. Dark enough to be words on white, and tinted to 10% or so behind a chip or a notice.
- **Series 1 to 5:** Charts and calendars, in that order and never cycled. They're told apart by readers with each kind of colour blindness on white; a sixth series folds into "Other".

A critter's status is a dot in one of three: good while it works, bad while it needs someone, series 1 (blue) once it's done or has work to look over.

### Named Rules

**The Ribbon Rule.** The ribbon red means now and nothing else. An error is Bad, which is darker and always comes with words.

**The Words-Too Rule.** Colour never carries a state alone. A low need's name changes with its bar, a chip says "Needs you", and a delayed train says how late.

**The One Navy Rule.** In any one panel, navy marks one place you are and one thing to do. Picking a view, a person or an aisle uses the segment strip instead.

## Typography

**Libre Franklin**, at every level, in the page and on the scene's own calendar page, notes and whiteboard. It's a plain American gothic drawn for newspapers and timetables: narrow enough for tables, clear at small sizes.

- **Heading** (600, 1rem, 1.35): A panel's name on its band; a dialog page's name.
- **Subheading** (600, 0.875rem to 0.9375rem): A part of a panel, a critter's name, the town's name.
- **Body** (400, 0.875rem, 1.45): What a panel says. An agent's own words and a task's title are body.
- **Label** (400, 0.8125rem, 1.45): What's said about something: when, who, how many, how it's kept. It's the smallest text in the interface.
- **Figure** (600, 1.125rem to 1.75rem, tabular): One number that is the point of a panel, such as "4 letters waiting" or a view's headline sales.

Hierarchy is weight and ink before size. Nothing is set in capitals, italics or spaced-out letters, and nothing sits above a heading to announce it.

## Layout

The canvas fills the viewport edge to edge, with no page header, footer or frame. The page keeps a 320px minimum width and never scrolls.

One tray floats bottom-centre, 1rem from the bottom (inside the safe area) and up to 66rem wide. It holds three zones between vertical rules:

- **Household** (left): the portraits, then the chosen critter's name, status chip and task, which ends in an ellipsis when it runs out of room.
- **Place** (centre): the town's name, cut to 16rem; under it pause and play beside the purse; then the polite live status line, which says what's happening and stays empty otherwise.
- **Controls** (right): recentre, the org chart, the two shops and options as plain glyph buttons, then Live, Build and Buy.

One card at a time stands 0.75rem above the tray, over its left end in Live and its right end in Build and Buy: the chosen critter's, a piece's, a flower's or a pet's, or a palette.

At 1120px and below the tray becomes compact: up to 34rem wide with the zones in three ruled rows, and the card centres over it. At 540px and below the glyph buttons and the modes take a row each, shared out evenly. At 480px and below a card spans the screen. A card that would run off the top scrolls instead, its band staying put.

Space runs 0.25rem inside a group, 0.5rem between things that belong together, 0.75rem between parts, and 1rem at a panel's edges.

## Elevation & Depth

Two levels: the scene, and what's laid on it. Everything over the scene has the same **Lift** (`0 1px 2px` at 20%, `0 14px 34px` at 28%, both in navy) and no edge line. Nothing inside a panel is raised, except the chosen segment in a strip, by a 1px shadow. A dialog dims the meadow in navy at 42%.

## Shapes

Corners are small: 0.375rem on controls and parts, half as big again on panels, and a full circle only for a status dot, a radio and a person's photo. Portraits are squares with the control's corner.

Icons come from one family: a 24px grid, round caps and joins, no fill, a 1.8 stroke in the current colour. Generated views and the shared parts also use Lucide, which is drawn the same way.

## Components

### Tray

- **Portraits:** 2.9rem square, on a pale ground with a hairline edge; the chosen one takes a 2px navy edge. A status dot sits at the bottom right, ringed in white: green at work or managing a team that is, red when it needs someone, blue when it's done. It breathes only while the critter needs someone. A need running low shows its glyph at the top left, in Bad. A critter that heads a team wears a crown at the top right, in ink on white, and its tooltip says how many work under it. Heads come first, with a hairline rule before everyone else.
- **Status chip:** A tinted label beside the name, saying what the critter is doing: "Working", "Reading", "Needs you", "To look over".
- **Pause and play:** A two-item segment strip. Pausing holds every critter's needs still for everyone; there's no faster speed and no clock, since the time is the owner's own.
- **Glyph buttons:** 2.4rem, no edge, tinted on hover, each named by a tooltip.
- **Modes:** A glyph and a word each. The mode in force is the tray's one navy block.
- **Purse:** An acorn and a tabular figure, with what was just earned rising beside it.

### Head band

A navy band across the top of anything someone opened: a piece's, flower's or pet's card, the options, a shop, a brief. It holds the name, sometimes a line under it, and the close button, and stays put as what's under it scrolls. The critter's card has none, because the tray raises it rather than someone opening it, and because its views are its heading.

### Segment strip

One of a few views, people or aisles, picked from a strip on the pale ground: the chosen one is white with a small shadow, the rest muted. It's on the critter's card, the errands on a piece, the shops' aisles, Buy's aisles, and pause and play. The strip wraps when it has to, and shares its width out evenly on a phone.

### Buttons and fields

- **Main button:** Navy, one to a panel.
- **Outline button:** White with a field border, tinted on hover. "Ask Pip", "Add", "Take out" and the like.
- **Option pills:** Outline buttons that fill navy when pressed, for a setting such as how many AI calls a day.
- **Fields:** White with a field border. A line under a form is kept for how it went, in muted ink or Bad, so a message never moves the card.

### Critter card

The chosen critter's four views: Needs, Tasks, Schedule and Memory. Under the views, a line of its brief with "Edit" (or "Describe", when nobody has written one), for its owner.

- **Needs:** Six in two columns, each a glyph, a name and a 6px flat bar on a tint of its own colour: Good at 60 and above, Warn from 30, Bad below, when the name turns Bad too. A need being seen to has a pair of rising chevrons. A line over them says how the critter is.
- **Tasks:** One row each: a status dot (an open ring while it waits), the title, its state in words, and what can be done about it. A task shared out among the critter's team has its parts under it, smaller, on a hairline down from its dot: who has each in bold, the part, and its state. The form to give another sits below.
- **Schedule:** Each shift is when, then what, ruled between; then the line to set another, then what the critter does with its free time, how many calls that may take, and its last few choices.
- **Memory:** What it remembers, as its agent wrote it, in a scrolling part of its own, and when it was written.
- **Notices:** Above the views: a question from its agent on a Bad tint, then finished work to look over on a blue tint with its report, its keepsakes and the verdict. A consultation with a neighbour is a plain hairline part, since it waits on nobody.

### Piece card

What a piece of furniture holds, written out in full. The card isn't drawn to look like the piece: the piece is right there in the meadow, with a navy ring on the ground round it while its card is open.

- **Order:** What it shows; how that's kept and who to ask; what a critter can be sent to do there; then, under a rule, what the piece is, as a line and a short table (Plugins, Good for, Room for, Here now, Worth).
- **Calendar:** Today's date as a small tear-off block under a ribbon-red month, beside what's on.
- **Letterbox:** The figure, in words: "4 letters waiting".
- **Potted plant:** A bar and what it amounts to: "86 of 100: Flowering".
- **Kanban board:** Columns on the pale ground, each headed with its name and count, holding white cards.
- **Filing cabinet:** A ruled list of notes that open in place.
- **Whiteboard:** Its diagrams, redrawn in Almanac's colours.
- **Fridge, freezer and pantry:** A two-column list of what's in, each with its glyph and count.
- **Tanks:** The one illustration, since a fish tank is for looking at: how it's kept shows in the water, the plants and the fish. A bar, a word and a button for each care sit under it, and what's planted under those.

### Views

A piece wired to a service shows a view: blocks from the kit in `packages/core/src/ui/views`, laid out by an agent and filled with the service's data. The blocks are headline figures, a calendar, a board, a table, a chat, charts, departures, weather and a list. They're Almanac's own components, so a view is never styled by whoever built it. Its frame says how fresh the data is, and has the button that asks for it to be built again. In a piece's card the frame is the card's own top, reaching its edges, and stays put as the card scrolls; under it, in the town's own voice, is who built it and what it was asked to show. See `npm run gallery --workspace @punktown/core`.

### Org chart

Who works for whom, in the shops' dialog: the band, the chart on the pale ground, and the critter picked in it on the right (underneath on a phone). A critter is a white card with its portrait, name, status dot and status; the picked one takes a navy edge. Managers stand over their teams, joined by plain lines in the field border's grey, and the picked critter's own lines are navy. A line with work going down it now is green, whoever is picked, and that work is named in green under the job beside the chart. An offer nobody has settled is dashed. A line under the chart explains each of the two while there is one. Critters with neither manager nor team stand under a rule, "On their own". The picked critter's jobs and team are ruled lists with the job in full and an outline button to end it, over the form to offer another.

### Shops

Mossbell Market and Pondweed & Paws share one dialog: the band, a strip of aisles, tiles on the left and the basket on the right (underneath on a phone). A tile is a glyph on a tint, a name, the pack and how many are at home, the price, and "Add" or a stepper. The basket sits on the pale ground: its lines, the total against the purse, how full the kitchen would be, why it can't be bought if it can't, and "Check out".

### Options and other dialog boxes

Options has its pages down the left as a list, the open one tinted; on a phone the list keeps only its glyphs. A page is a heading, a line on what it's for, and its settings in bordered parts. Choices that need explaining are radio cards: the chosen one takes a navy edge and a tint.

### Build and Buy palettes

Build's palette is two rows. What to build comes first: the four shapes as glyph-and-word toggles, navy while held, then the ten paints, each a small swatch of its roof over its walls, the chosen one ringed in navy. Under them are the tools, then undo, redo and the sound switch after a rule. While the tool in hand has no use for a shape or a paint, none is marked. Buy has its aisles as a strip, with another beside it, once any house has an upstairs, that names the floor being furnished between a way down and a way up. Then come the aisle's pieces: a glyph, a name and a price each. The piece in hand is tinted with a navy edge. A piece the town can't afford is faded but can still be tried for size.

### Sign-in

A white card over the still meadow, washed in navy: the name, one line on what PunkTown is, and Google's own button, which keeps Google's look.

### Speech bubbles

What critters say to each other, over their heads on the page rather than in the scene, so the words read at any zoom and never get in the way of a click. White with a hairline edge, a soft shadow, a control's corner and a small tail at whoever is speaking, up to 15rem wide. Whoever's agent is thinking of the next line has three breathing dots. A thought spoken to nobody is in muted ink on the pale ground, with a dot in place of the tail. Two bubbles close together lean apart.

### Tooltips

Navy with white label text and a small arrow, after 250ms.

## Motion

A panel rises 0.5rem as it fades in, over 220ms on `cubic-bezier(0.16, 1, 0.3, 1)`. Bars take 600ms to reach a new level, and colours 150ms to 200ms. A dot breathes only while something waits on a person. `prefers-reduced-motion` cuts all of it to almost nothing, and critters go straight to their spot rather than walk.

## The Scene

The meadow is where the colour is. Its houses, trees and sea are strong flat paint under fine ink, and it keeps its own palette (butter, sage, lilac, teal and terracotta for what the household owns), which the interface never borrows.

### Camera

- **Character:** A model you turn in your hands, as Townscaper's is: a long 36° lens, and a view that follows where it's sent a little behind, settling in about a quarter of a second, or about twice that when it goes somewhere by itself. With reduced motion it goes straight there.
- **Opening view:** 25 units off and 41° over the horizon, close enough to count bricks, with the household in the middle. A tall, narrow screen stands further off.
- **Turning:** Dragging the main button, or one finger, turns the view and tilts it, from nearly down at the water to nearly overhead. While the main button is busy building or placing a piece, the middle one turns instead.
- **Sliding:** Dragging the right button, or two fingers, takes hold of the ground, which stays under the pointer. The view never looks off the island.
- **Zooming:** Scrolling or pinching goes from one critter filling the screen to the whole island with sea round it.
- **Close-up:** Choosing a critter, in the meadow or by its portrait, brings the view in to a little over half its opening distance (14 units off), with the critter a little up the screen from the tray, or well up a phone's, whose tray and card cover the lower half. It keeps to the side it was on, unless something built is in the way, when it goes round or up only as far as it takes to see the critter. It never backs away from a critter it's already nearer to, doesn't follow one about, and stays put in Build and Buy.
- **Pressing:** A critter, pet, piece or flower answers when the button comes up where it went down, so a drag can start on one. Critters, pets and flowers have an unseen margin round them, since each is narrower than a fingertip from the opening view.

### Solarpunk

The village runs on sun, wind and rain, and has let its garden have the run of it. Four things make it solarpunk, and anything new should have at least one of them:

- **Leaves over every hard edge.** Turf on roofs, gardens behind battlements, hedges along eaves and strands hanging down walls. The higher up a straight line is, the more it wants something growing over it.
- **Working parts, on show and handsome.** Panels, wind wheels, vents, rain butts and solar lamps are out where they can be seen, in cream enamel and copper with a little gold, never grey boxes.
- **Sunlit materials.** Warm plaster and sandstone under verdigris, sea blue, copper, ochre and terracotta, with aqua glass. Nothing is cold grey, and iron is a deep green (#2c5b55).
- **Light after dark.** Glass domes, vents, lanterns and lamps glow with what the day gave them.

It's hopeful rather than ruined: overgrown because it's cared for, never derelict. It's a village, so everything is house-sized and hand-made, with no towers of glass, neon or smoke stacks. Steampunk's gears, rivets and soot belong to another style. A style is data (`src/punk`), so there can be others beside this one.

### Village and sea

- **Ink:** Every edge in the scene has a fine dark-blue line, faint where faces crease and strong where one thing stands before another. One pass over the finished picture draws it, so nothing is outlined by hand, and it's a pixel wide near or far.
- **Wash:** The same pass leans shade to blue and light to warm, darkens the corners of the picture and lays a trace of paper grain.
- **Land:** Rises out of the sea on courses of sandstone, mossier at the waterline, under a brass-yellow band (#d59a45) and a rim of paving. Grass covers whatever isn't paved. Paths are uneven paving, and planks where they cross the sea on piles. A few gulls sit about.
- **Sea:** Pale shallows and a rim of foam against whatever stands in it, one slow ripple outside them, and the village mirrored in it. A new town is nothing but sea. Reduced motion holds it still.
- **Trees:** Round clipped crowns of three clumps, in greens from lime to bottle. They come up by themselves on land nobody is using.
- **On a slow computer:** The picture gives up its smoothed edges first, then its reflections and some sharpness, and keeps its colours, ink and patterns. The interface over it stays sharp.
- **Detail by distance:** Bricks and paving vary in shade from one to the next. Their joints, and the tufts in the grass, fade out as the camera draws back, so the island never turns to noise.

### Daylight

- **Character:** The real time of day where the town's owner is, the same for every player: a friend abroad visits by the owner's moonlight. Nothing else tells the time.
- **Hours:** A moonlit blue night until about 4:45, a lavender first light at 5:45, peach dawn at 6:45, a clear turquoise day from 8 until 5, golden light at 6:30, a rosy dusk at 7:30, periwinkle twilight at 8:30, and night again from 9:30. Each eases into the next, looked at again every minute. The hours stay the same all year.
- **Light:** The sun stands where it always does, so shadows never swing; only its colour and strength change. Light only leans warm or cool, never strongly tinted, since a strong tint muddies the greens: at night a pale periwinkle fill and a dim blue moon keep every critter readable.
- **Sea and sky:** The sea carries most of the hour's colour: turquoise (#36a2a4) by day, grey-green at dawn, slate blue under a rosy dusk, and deep blue (#23506f) at night. It fades into a haze of the sky's own colour before it ends. Tilt the view down and the sky shows: the haze paling as it climbs, with faint banks of cloud.

### Garden

- **Bed:** A raised bed that finds itself a plot, as all the household's things do: warm soil (#a8835f) boxed in by four boards of the furniture's wood.
- **Flowers:** Each task done in the last week blooms there, drawn as the meadow's own flowers are: a sage stem and a round head in pink, butter, lilac or teal. A flower whose agent left a keepsake carries a small paper tag on a dark-wood stake beside it. The chosen flower stands in a navy ring.

### Scale

One scale runs through the village, set by its doors: 0.62 wide and 0.95 high, under a storey of 1.25. Critters and everything of theirs (desks, stations, furniture, pets, the board and tray, picnic things and flowers) are modelled larger than that, to suit themselves, and stand at 0.6 of their modelled size (`householdScale`). The widest critter then goes in at a door with room either side (none is wider than 0.35 from its middle as modelled) and the tallest keeps its ears clear of the frame, a fridge is lower than the door beside it, and the tallest piece, a shower, fits under a ceiling. Everything of the household's shrinks together, so a critter still fits its chair. Buildings, trees, lamps and the plants round walls are drawn at their own size, and so are the dot over a critter's head and the bed of finished work, which have to be seen and pressed from across the village.

### Furniture

- **Look:** Cel-shaded, low-poly pieces in the meadow's own colours, front facing the way they're turned: a wooden bookshelf of butter, sage, lilac, teal and terracotta books; a sage filing cabinet; a workbench with a terracotta toolbox and a lamp; a teal letterbox with a terracotta flag; a calendar on a wooden stand, its paper page under a terracotta band with the month, the day large in deep leaf and what's on beneath; a low bed with a lilac blanket and butter pillow; a round snack table with berries; a pink armchair; a white tub of teal water with bubbles; a terracotta toy chest with a ball and a block; a low tea table with a pink teapot; a butter beanbag; a leafy potted plant; and a round lilac rug with a paper ring.
- **Treasures:** Smaller garden ornaments, in stone (#d3ccbc, darker #aaa190), brass (#d6a94e) and the meadow's own colours: a terracotta watering can with a deep leaf rose and handle, so it stands out on the grass; a gnome in a teal coat and pink pointed hat with a paper beard; a six-sided stone sundial with a brass gnomon and a ring of hours; a brass spyglass on a wooden tripod, tilted up; a stone bird bath of teal water with a butter bird on its rim; and a stone lantern whose light box glows warm (#ffcf6b). Critters walk round them and nothing uses them.
- **Placing:** Pieces stand anywhere on land or a pier, square to the meadow, a quarter turn at a time, lining up on a quarter-unit grid. They sit on any floor, so a rug indoors shows. The piece in hand is a ghost in build mode's tones: sage where it fits and terracotta where it doesn't. A piece picked up to move leaves its spot until it's put down.
- **Walking round:** Critters walk round solid pieces, into a bed or armchair from the front, and straight over a rug or beanbag.
- **Hooks:** Some pieces show what an agent wired them up to. The calendar writes what's on today under the day in Libre Franklin ("Nothing wired up", in sage, until it's wired); the letterbox keeps its flag up while letters wait, up to three poking out of its mouth in paper and butter; the potted plant flowers in pink and butter at 80 and over, and wilts below 40, its leaves drooping butter and wood.
- **In use:** Critters use what the household builds before anything in the yard: they stand in front of a work piece or a toy chest, sit round a snack or tea table, and climb up into a bed, armchair or beanbag, one to a seat. A work piece shows its sign of use as a yard station does. A critter shuffles over in a seat near a wall until all of it is clear, and keeps the same room from walls as it walks, except where squeezing by is the only way. A seat right against a wall or another piece goes unused, and so does a bed or armchair with no room in front to get in. Resting and waiting critters keep off ground a piece covers.
- **Cooking:** A critter making a meal goes from piece to piece: it reaches into the fridge and looks along the shelves (fetch), chops quickly or stirs at the counter, mixer and hob, leans over the counter to plate up, takes bites at the table, and scrubs at the sink. Between steps it carries what the last left it, small and low-poly in front of its middle: a paper bag with a leek and a carrot, a cream mixing bowl of butter batter, a terracotta pan, a white plate with a teal rim and its meal, then the same plate smudged. It puts it down once it's there.
- **Washing:** A grubby critter steps into a corner shower (porcelain tray, mint tiles with sage grout, a glass screen that mists over, the water a pale teal cone from a round head) or sits in a porcelain slipper bath on brass feet, sunk to its middle in the water under heaped foam with a butter rubber duck. Pastel soap bubbles (white, blush, lilac, mint and cream) float up off it and pop, soft white steam puffs rise and fade, and in the shower thin streaks of water fall from the head. A frosted oval blurs it while it's in the water: the meadow behind blurs and shows faintly through a soft white-to-blush haze with feathered edges, over its body and not its face, fading in as it steps in. It dries off at a wooden towel rail with a pink towel over its head, the rail one towel short, then brushes its teeth at a pedestal basin under a round wood-framed mirror, a sage toothbrush at its mouth and froth bubbling off it. A grubby critter trails three wavy green-grey wisps of stink with a fly circling its head; one fresh from a wash twinkles with butter sparkles. Reduced motion holds the bubbles, steam and wisps still and drops the blur's fade.
- **Playing:** The play aisle's pieces. A television on a low wooden cabinet with dark wood doors, its screen a dark slate (#2f3b38) in a steel bezel until someone watches, when a cartoon comes on: a sun bouncing over sage hills, a paper cloud drifting by, under a sky that turns from morning blue to noon, sunset peach and dusk lilac. Its watchers sit back on a sage sofa (#7fa38a, lighter cushions #a9c7a2, a butter pillow) facing it, giggling now and then, or on the floor in front of it. A pool table of felt green baize (#4f9468) with deeper rails (#3d7a55) on four wooden legs, six dark pockets and seven pastel balls racked at one end, which roll about and bounce off the cushions shot after shot while critters play, each critter leaning low over the table with a wooden cue, then straightening to watch. A swimming pool sunk into the ground: pool-blue water (#7ccbd9) in a porcelain edge with a pale tile line, a brass ladder over the back and a pink and white float ring; swimmers step in over the front edge and sink to their shoulders, bobbing as they paddle, with thin white rings of ripples spreading out round them and drops flung up now and then, in the pool and in the sea alike. Reduced motion holds the cartoon, the balls and the ripples still.
- **Tanks:** The tanks aisle's pieces, each on a wooden cabinet or a little three-legged table so the glass is at a critter's eye level, open-topped inside a dark steel frame (#76837f) so the camera looks in. A fishbowl with a goldfish (#f39a4c); a fish tank of little neon, pink and butter fish with an air stone and a stone castle; a long aquarium with coral, a treasure chest and a shoal; a moss jar under a cork with a toadstool and a ladybird circling the moss; a glasshouse terrarium with a gable roof and a brass ridge, ferns, moss and a snail on its rounds; and a vivarium with a branch, a pool and a gecko (#9cc46a) climbing it under a lamp hood. Fish swim back and forth at their own heights, tails wagging, and come to the front glass while a critter watches; the critter stands nose to the glass, its head following them, with a hop now and then. How each is kept shows as on its card: water tinted clear blue (#6cc0d6), cloudy or murky green with algae, hungry fish at the surface, flakes falling after feeding, plants yellowing and drooping, droplets after misting and smudged glass. Whatever's planted grows in the bowl or on the tank's floor, in the same places as on its card: eelgrass ribbons (#6fa86a), hornwort whorls (#5d8f4e) and red ludwigia (#d0705e) along the back, an Amazon sword's broad leaves (#79b65f) and a Java fern (#4f7d4a) on driftwood (#8b6a4a) in the middle, moss balls (#5f8f45) at the front, and lily pads (#79ad5e) with pink flowers (#f4b6c2) floating at the top. Reduced motion holds the fish, flakes, bubbles, plants and creatures still.

### Building

- **Character:** Nobody draws a wall. A click says where, and the village works out what goes there, as Townscaper and Tiny Glade do: every wall, roof, arch and flower box follows from the blocks round it, and comes out the same on every screen.
- **Plots:** An uneven grid of four-sided plots, so streets wander and no two houses are quite the same shape. Its lines show only while building, navy at 16% on land and white at 50% at sea.
- **Paints:** Teal (#58bdb6), sunflower (#f6cd62), cream (#f2e4c4), poppy (#e46f55), bluebell (#7ba4e0), apricot (#f3a765), mint (#7fcc9b), berry (#cc6787), blush (#f3c3a1) and stone (#dccfae). Each brings its own roof tiles and woodwork, warm against cool, so nobody chooses more than one colour. Roofs are shared out so a street never runs to one of them: three in verdigris, two in sea blue, three in copper, one ochre and one terracotta.
- **Houses:** Brick, on a sandstone footing with pale bands between storeys. Neighbours of one shape and paint are one building. Doors face a path where there is one, under an awning or beside a lamp; windows have sills, shutters or flower boxes, and light up at night.
- **Upstairs:** The top storey of a taller house is plaster in its paint, whitened by half, framed in warm timber (#8a5938) with posts, rails and struts. It juts 0.1 past the storey below, on the ends of its beams.
- **Roofs:** Following the outline, with gables on the short ends. Half are laid with turf (#74b548), hedged along the eaves with leafy clumps, flowers and hanging strands; the rest are tiled. One block alone over others comes to a steep tiled spire. Where a side has room, a window comes up through the roof: a whole bay with a pointed window on a steep one, a small gabled dormer on an ordinary one.
- **Panels:** Nearly three roofs in four have a row of solar panels, only on slopes that face the sun and are clear of windows and chimneys. They're blue or teal cells under fine pale wires in a cream frame, lifted just off the roof.
- **Vents and chimneys:** Most roofs have one or the other. A vent is a cream enamel post with a copper collar, a lamp round its neck and a round cap. A chimney is brick, and three in five smoke in small pale puffs, which have no ink.
- **Masts:** Spires, most towers and now and then a castle carry a wind wheel or, one time in three, a flag. A wheel has three slim cream blades 0.72 long on a copper housing, all facing the way the flags blow, and goes round in five to eight seconds, each at its own pace. Reduced motion holds them still.
- **Round and castle shapes:** Towers are round, under a tiled dome with gold ribs, a glasshouse dome with cream glazing bars, or a pointed hat of tiles. A dome has a glazed lantern and a copper cap on top, and a glass one glows all over at night. Castles and keeps are cut stone, a little weathered, with a garden along the top behind battlements: turf, flowers, bushes and small fruit trees, some of it trailing out over the walls. A round block with nothing under it but the wall beside it is a turret on a corbel; a tower standing on a wider one gets a skirt of tiles; castle walls over a path are a gatehouse with a portcullis.
- **What holds things up:** Anything with nothing under it stands on something: arches between piers in the sea, posts and brackets on land, an archway where a row of blocks has a gap beneath it.
- **Greenery:** Bushes, foxgloves and flowers along the feet of walls on grass, pots on paving, always clear of doors, and climbers up three in five of the walls that stand in grass, more than half of them in flower. Some bushes are in full pink (#ef93ae) or golden (#f3b84f) bloom. Here and there a copper rain butt with iron hoops stands in for a bush.
- **Streets:** Lamps along paths are lanterns on deep green posts, under a small panel tilted at the sun. Narrow streets are crossed by strings, half with cloth flags and half with paper lanterns that light at dusk.
- **Landing:** A new block springs up out of what it lands on, overshoots a little and settles in under half a second, and its neighbours give slightly. A stroke lands block by block. Each has a soft pop, higher the higher up it is; land has a splash. Reduced motion puts everything straight in place.
- **Ghost:** What a click would do, before it's done: a glassy block with navy edges in the paint in hand, or terracotta round what would go.
- **Looking in:** A house opens up while there's a critter in it, while the piece whose card is open stands in it, or once the pointer rests on it. It opens like a doll's house, and nothing in it moves or changes shape: a wavy cut passes through from the side nearest you to the back, in about half a second. You look at one floor at a time, all there from wall to wall, with the storeys under it still shut behind their walls, doors and roofs. Back walls stand to the topmost ceiling, plastered inside with their windows, and every floor over yours keeps a ledge of boards 0.32 deep along them, so the room below is still in full view. Going up, the next floor comes out from the back towards you. The walls between you and its rooms are cut just under that floor's window sills; they trade places as you turn the view. The cut is a gentle wave the whole way round, sweeping down off a back wall by the corner, or off a tall part of the house to a low one, and always clear of a door or window, never a step. Along it a wall shows its thickness: a paler shade of its paint with a strip of cream plaster on the room's side, and doors, frames and timbers cut down with it. The back of a wall or a roof never shows, so a neighbour's roof is closed off in the finish of its own wall where it leaned on the house you're looking into. In Buy every house is open at the one storey being furnished, with nothing left over that to hide the rooms behind it, and in Build every one is shut. Floors are warm boards (#dcb27c).
- **Stairs:** Any house with a floor over another gets a flight of seven steps up to it, 0.4 wide, along a wall where there is one, turning a corner or following a round tower where it must. Treads are paler than the floorboards, sides are the boards' own colour, with a pale rail on dark posts down the open side and round the well upstairs. They keep out of the way of doors and of furniture.
- **Old walls:** Walls drawn by hand, from before building was by the block, still stand: brick on a grey footing under a pale coping, with round posts at their joints.

### Critters

- **Character:** The household as the same characters as their portraits: low-poly, toon-shaded figures in each portrait's colours, with flat dark eyes and pink cheeks. They are drawn in every mode.
- **Where they go:** Status, what its agent is doing and the real clock decide it, the same for every player. A working critter stands at its own desk, or treads water while there's no land for one, or at a piece its agent's step calls for: one the household built if there's a seat free, or else the yard's station. A critter that needs you comes to the front of the village, facing the viewer, and waiting critters gather there, one to a plot, those bringing work to look over behind those that need you. A done critter wanders the rest of the land, sitting a while (30s) in each of its own spots, so two never share one. A critter on a break goes to a built piece for its need, or else the need's own place, unless it needs you.
- **Desks:** A plain wooden desk (#d4a47c top, #a97c5a legs) per critter, with a sage-grey laptop open towards it, or, for a critter at a writing desk, an open cream notebook (#fff9e8) in a terracotta cover with a butter pencil across it and a small butter-shaded lamp, a pink mug, and a stack of paper for each of its tasks still waiting (up to 8 sheets, alternating #fff9e8 and #f6eedb, each a little askew).
- **Task board:** A cork board (#c99a6e on #a97c5a posts) with a warm-paper card pinned up in terracotta for each task waiting anywhere in the town, up to nine.
- **Out-tray:** A round wooden table with a sage tray (#86b57f) holding a stack of paper for the household's finished work.
- **Stations:** Where a working critter goes for what its agent is doing: the catalogue's own work pieces, facing the viewer with the critter on the near side, so you see both: the bookshelf, one book pulled out while someone reads; the filing cabinet (#9fb59a, drawers #c3d4bc), whose top drawer slides out full of paper while someone searches; and the workbench, whose lamp glows warm (#ffcf6b) while someone runs a command; and the letterbox, whose flag goes up, with a letter in its mouth, while someone fetches from the web. Each takes three at once.
- **Break spots:** One place for each need, on a plot of its own, taken seat by seat: a wooden picnic table with a bowl of terracotta berries (hunger), lilac nap mats with warm-paper pillows (energy), three butterflies in butter, lilac and paper looping over the flower bed (fun), a wooden bench to gather in front of (social), the sea by the shore (hygiene), and plump butter and pink cushions (comfort).
- **Calls on the way:** A critter whose task ends walks to the out-tray and hands it in, hopping twice if it went well and hanging its head if it failed; one starting a task takes its card down from the board (a hop and a reach) before settling at its desk. Both together go in that order. They are moments seen as the queue moves, not stored, and a critter hurrying to you drops them.
- **Walking:** An unhurried amble of 1.3 units a second, in small hops, around walls, the desks, the board and the tray, turning the short way round. Where only the sea will do it swims, up to its shoulders, with ripples round it. A critter starts out standing where it belongs when the meadow opens, rather than walking there. Critters passing within 0.7 units of each other nod hello, at most every 5s.
- **At a station:** A critter reads with small turns of the page, rummages with its head down in the drawer, hammers at the bench, and bobs up on its toes to post. While its agent thinks it stays at its desk, looking up and slowly about, or ponders in a built armchair.
- **On a break:** A critter munches at the table, curls up breathing slowly on a mat, hops and spins after the butterflies, turns and bobs as it chats, wiggles and splashes in the sea, and settles squashed into a cushion.
- **Small moments:** A working critter patters at its desk, and every 10s glances one way, stretches, then glances the other way, each critter on its own beat. One that needs you hops every 1.8s to catch your eye. A done one sits still and looks about every 9s. Point at any critter that has arrived and it turns to look at you.
- **Needs-you dot:** The tray's dot floats over the head of a critter waiting on you: Bad's red in a white ring, breathing its halo on the tray's 2.4s loop, drawn flat and over everything so nothing hides it.
- **Work to look over:** A done critter whose finished work nobody has looked over comes to the front of the village too, behind every critter that needs you, with the same dot in blue, which keeps still: it is waiting with something, not on anything.
- **Reduced motion:** Critters move straight to their spot, skip their calls on the way, keep still and stop wandering, the butterflies hold still, and the dot doesn't breathe.

## Do's and Don'ts

### Do:

- **Do** let the island and its sea fill the viewport, and keep what's laid over it to one tray and one card.
- **Do** take every colour, corner and shadow from a token in `almanac.css`, and change the token when the look changes.
- **Do** say a thing in words first. A glyph, a bar or a colour comes beside the words.
- **Do** align figures, and give a column of them tabular numerals.
- **Do** give anything new in the scene a flat, strong colour and let the ink pass outline it; use a pattern (brick, paving, planks) only on something built.
- **Do** label sample or made-up data plainly where it shows.

### Don't:

- **Don't** draw the interface as a thing: no paper, cork, tape, wood, tags, awnings or handwriting.
- **Don't** use the ribbon red for errors, or navy for a choice that a segment strip can show.
- **Don't** set text below 0.8125rem, in capitals or with spaced-out letters, or put a small label above a heading.
- **Don't** mark a card or a notice with a coloured stripe down its side; tint the whole of it.
- **Don't** put a bordered part inside another bordered part.
- **Don't** use emoji, or mix in icons of another weight.
- **Don't** outline models by hand, or bring the scene's palette into the interface.
