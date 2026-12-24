---
sidebar_position: 4
title: Furniture
---

# Furniture

Furniture is what makes a crib yours, and it also does a job. Critters use it while their agents
work and while they see to their needs. Some pieces show things from outside the crib, and some
keep things for agents.

Every runner and player reads the same catalogue (`furnitureSpecs` in `@cribbit/crib`), so a piece
means the same to everyone: the meadow draws it and sends critters to it, and an agent can find it
by what it's for.

Each piece costs acorns, which the crib earns by finishing tasks (see
[Acorns](./the-meadow.md#acorns)). Putting a piece away gives its price back. Prices live in
`furniturePrices` in `@cribbit/models`, beside the list of pieces, so the rules can charge them.
[Treasures](#treasures) aren't bought: the crib finds them.

## Work aisle

| Piece          | Price | Whose plugins critters use there        | Shows or keeps                       |
| -------------- | ----: | --------------------------------------- | ------------------------------------ |
| Bookshelf      |    30 | Reading and research                    |                                      |
| Filing cabinet |    30 | Documents, notes and files              | Keeps **notes**                      |
| Workbench      |    35 | Code and automation                     |                                      |
| Letterbox      |    20 | Email, messages and the rest of the web | **Letters waiting**: unread mail     |
| Calendar       |    25 | Calendars and bookings                  | **What's on today**: today's events  |
| Kanban board   |    40 | Tasks and projects                      | Keeps **cards** in columns and lanes |
| Whiteboard     |    40 | Drawing and design                      | Keeps **diagrams**, drawn in Mermaid |

Furniture is what critters can do. A calendar service added as a [plugin](./cli.md#plugins) is used at
the calendar, so a crib with no calendar can't use it until the household buys one. The work yard has
a bookshelf, a filing cabinet, a workbench and a letterbox of its own to start with. A piece the
household buys comes first, and the nearer it is to the desks, the sooner the work is done.

## Home aisle

| Piece       | Price | What critters do there                                     |
| ----------- | ----: | ---------------------------------------------------------- |
| Bed         |    40 | Nap, for **energy**                                        |
| Snack table |    25 | Eat berries, for **hunger**                                |
| Armchair    |    30 | Get cosy, for **comfort**                                  |
| Sofa        |    35 | Sit two side by side, for **comfort**, or watch television |
| Tea table   |    30 | Gather round for a chat, for **social**                    |
| Beanbag     |    20 | Sink in, for **comfort**                                   |

## Kitchen aisle

| Piece        | Price | What it's for                                                  |
| ------------ | ----: | -------------------------------------------------------------- |
| Fridge       |    45 | Keeps up to 30 **chilled** groceries                           |
| Freezer      |    35 | A chest freezer that keeps up to 24 **frozen** groceries       |
| Pantry       |    30 | A tall cupboard that keeps up to 40 **dry** groceries and tins |
| Counter      |    25 | Chopping, plating up, and eating standing up                   |
| Stand mixer  |    30 | Mixing batters and doughs, and blending                        |
| Stove        |    40 | Frying, boiling and simmering on the hob                       |
| Oven         |    40 | Baking and roasting                                            |
| Microwave    |    25 | Warming things up quickly                                      |
| Sink         |    30 | Washing up after a meal                                        |
| Dining table |    45 | Eating sat down, four to a table                               |

The fridge, freezer and pantry hold the groceries the household orders (see
[Groceries](#groceries)). Click one in Live mode to open it and see what's on its shelves.

## Bathroom aisle

| Piece      | Price | What critters do there                        |
| ---------- | ----: | --------------------------------------------- |
| Shower     |    40 | A quick hot shower, for **hygiene**           |
| Bathtub    |    45 | A long bubble bath, for **hygiene**           |
| Towel rail |    15 | Dry off after a wash                          |
| Basin      |    25 | Brush their teeth after a wash, at the mirror |

## Play aisle

| Piece         | Price | What critters do there, for **fun**                          |
| ------------- | ----: | ------------------------------------------------------------ |
| Toy chest     |    25 | Play with its toys                                           |
| Television    |    40 | Watch a cartoon, from a sofa or chair facing it or the floor |
| Pool table    |    50 | Play pool, three to a table, leaning in with a cue           |
| Swimming pool |    60 | Swim, sunk into the lawn, three at a time                    |

See [Playing](#playing) for how critters choose between them.

## Tanks aisle

Fish tanks and terrariums, three sizes of each. Critters gather at the glass to watch, for
**fun**, and you keep the life inside them (see [Keeping a tank](#keeping-a-tank)). The fishbowl,
fish tank and aquarium have room for plants from the [pet shop](#the-pet-shop).

| Piece     | Price | What's inside                                       | Watchers | Plants |
| --------- | ----: | --------------------------------------------------- | -------: | -----: |
| Fishbowl  |    20 | A goldfish going round and round, on a little table |        1 |      2 |
| Fish tank |    45 | Little fish, an air stone and a castle              |        2 |      4 |
| Aquarium  |    75 | A shoal, coral, a treasure chest and two air stones |        3 |      7 |
| Moss jar  |    15 | Moss, a toadstool and a ladybird, under a cork      |        1 |        |
| Terrarium |    35 | Ferns and moss in a glasshouse, with a snail        |        2 |        |
| Vivarium  |    65 | A branch, a pool and a gecko, under a warm lamp     |        3 |        |

## Groceries

Groceries come from **Mossbell Market**, the crib's online grocery shop: press the basket button
beside the camera's recentre button. It sells over sixty groceries in six aisles (fruit and veg,
dairy and eggs, meat and fish, bakery, cupboard and frozen), each in a pack enough for one dish,
for an acorn to four. Fill the basket, then check out: the acorns come out of the crib's purse and
the groceries are put away at once.

Each grocery is kept one way: **chilled** in a fridge, **frozen** in a freezer, or **dry** in a
pantry. The basket only goes through with room for everything, so the shop shows how full the
fridge, freezer and pantry would be with it put away, and says if the crib has nothing to keep
something in yet. Two fridges share the chilled food between them, filling the first before the
next. Putting a fridge away keeps its food in the crib's larder, out of sight until there's a
fridge to keep it in again.

The larder is `cribs/{cribId}/larder`, one document per grocery under its own name, with how many
the crib has. An order pays for a grocery at a time, so the rules can hold each payment to that
grocery's price (`groceryPrices` in `@cribbit/models`) for each one more there is.

## The pet shop

**Pondweed & Paws** is the crib's pet shop: press the paw button beside the grocery basket. It's
laid out like Mossbell Market, aisles of tiles to fill a basket from.
Its four aisles are **Cats & dogs**, to adopt from (see [Pets](#pets)), **Pet food**, **Toys**,
and **Aquatic plants** to grow in the aquariums.

| Food             | For | Price |
| ---------------- | --- | ----: |
| Tuna             | Cat |     2 |
| Chicken in jelly | Cat |     2 |
| Cat biscuits     | Cat |     1 |
| Beef chunks      | Dog |     2 |
| Dog kibble       | Dog |     1 |
| Lamb & rice      | Dog |     3 |

Each is one meal. A pet eats any food for its kind the crib has in, a bit of each.

| Toy          | For | Price |
| ------------ | --- | ----: |
| Ball of yarn | Cat |     3 |
| Feather wand | Cat |     4 |
| Toy mouse    | Cat |     3 |
| Tennis ball  | Dog |     3 |
| Rope tug     | Dog |     4 |
| Squeaky bone | Dog |     5 |

Toys don't wear out: a pet plays with every toy the crib has for its kind. The shop says so if a
basket has food or toys for a kind of pet the crib has none of yet.

| Plant        | Price | Grows                                         |
| ------------ | ----: | --------------------------------------------- |
| Eelgrass     |     4 | Long ribbons along the back                   |
| Hornwort     |     3 | A bushy stem along the back                   |
| Red ludwigia |     5 | Stems of red leaves along the back            |
| Amazon sword |     6 | Broad leaves fanning out in the middle        |
| Java fern    |     5 | Dark fronds tied to driftwood, in the middle  |
| Moss ball    |     2 | A soft green ball at the front                |
| Water lily   |     8 | A pad and a pink flower floating on the water |

Plants come home with the crib, to plant from an aquarium's card (see
[Keeping a tank](#keeping-a-tank)). The shop says so if the crib has no aquarium to plant in yet.

The crib's pet supplies are one document, `cribs/{cribId}/petSupplies/main`, with how many of each
it has at home. A basket is paid for in the same write that brings it home, and the rules hold the
acorns taken to the prices in `petSupplyPrices` (in `@cribbit/models`) for every one more there is.
Nothing can be sold back.

## Pets

Cats and dogs live in the crib alongside the critters. Adopt one from the pet shop's **Cats &
dogs** aisle: pick a coat, give it a name (the shop suggests one nobody in the crib has), and
press **Adopt**. A cat costs 40 acorns and a dog 50, and a crib keeps up to six.

| Cat coats                         | Dog coats                          |
| --------------------------------- | ---------------------------------- |
| Ginger, Grey tabby, Black, Calico | Golden, Chocolate, Spotty, Fox-red |

Nobody steers a pet. It goes about the home on its own, among the furniture or on the lawn before
there's any, pottering from spot to spot, napping (a cat for longer), and playing with its toys
every so often: every four hours with one toy, and more often with more, up to once an hour.

A pet has two needs, fewer than a critter, and they fall more slowly:

- **Fed**. A pet comes home fed. Once it's peckish it eats on its own, from any food for its kind
  the crib has in, one meal at a time, with its bowl in front of it. With none in, it sits by an
  empty bowl until someone buys some. A dog gets hungry a little sooner than a cat.
- **Play**. A pet with toys of its own keeps happy. Without any, it gets bored.

Click a pet in Live mode for its card: its name and coat, what it's up to, its two needs as bars,
how many meals the crib has in for it and its toys, with a button to the pet shop. Anyone in the
crib can rename it there.

Each pet is a document in `cribs/{cribId}/pets`, saying when it came home and last ate, and what
it ate. Everything else (what it's doing, where it is, how hungry and bored) every player works
out from those and the meadow clock, so everyone sees the same pet in the same spot, and nothing
is written as it goes about. Adopting it pays for it in the same write (`petPrices`, in
`@cribbit/models`). The first runner to join the crib feeds a hungry pet, writing its meal and
taking the food from the supplies together, and the rules let only food for its kind be taken,
one at a time.

## Cooking

A hungry critter in a crib with a kitchen makes itself a meal from the larder instead of snacking.
It picks a dish it can make with the groceries there are and the pieces the crib has, out of over
thirty: scrambled eggs, pancakes, porridge, bolognese, soups, a roast, curry, stir-fry, pizza,
dumplings, a toastie, a salad, a smoothie, cereal and more. Then, step by step:

1. **Fetch**: it takes what goes in the dish out of the fridge, freezer or pantry. Those groceries
   leave the larder as it starts.
2. **Prepare**: it chops on a counter, or mixes at a stand mixer.
3. **Cook**: on the stove's hob, in the oven or in the microwave, by the dish.
4. **Plate up** at the counter.
5. **Eat**, sat at a dining table, or standing at the counter if every seat is taken. Critters sat
   at a table together chat over their meal.
6. **Wash up** at the sink, or at the counter without one.

A dish skips any step it doesn't need: cereal is just fetched, plated and eaten. A critter carries
the meal from one step to the next (a bag of groceries, a bowl, a pan, a full plate, then a dirty
one), and its card says what it's doing, such as "Cooking an omelette on the hob". Its hunger
holds while it cooks and fills as it eats. Without what a dish needs, in the larder or the kitchen,
it has a snack at the picnic table as before.

The runner running the critter starts its meal, as `cribs/{cribId}/meals/{critterId}`, in the
same write that takes the groceries from the larder, so two critters never cook with the last egg.
The rules only let a grocery be taken for a meal started in that write, and only one of each
grocery it names.

## Washing

A grubby critter washes in the crib's bathroom rather than splashing in the pond. Each critter
would rather a shower or a bath, and keeps to it, so a household with both has some that shower and
some that soak. Then, step by step:

1. **Wash**: under the shower, with the water running and the glass misting over, or sat in the
   bath to its middle, with the foam heaped up and a rubber duck bobbing about. Soap bubbles float
   off it and steam rises, and a soft blur covers it while it's in the water, for its modesty. If
   its favourite is taken it uses the other; with neither, it splashes in the pond.
2. **Dry off** at the towel rail, rubbing its head with the towel it takes off it. Without a towel
   rail it dries off where it washed.
3. **Brush its teeth** at the basin, frothing at the mouth, or at the kitchen sink without one.
   With neither, it dries off a little longer instead.

Its card says what it's doing, such as "Having a bubble bath" or "Brushing its teeth". A grubby
critter trails wisps of stink, with a fly buzzing round its head, and one fresh from a wash
sparkles for a while after.

Nothing is written as a critter washes: the step it's at follows from how clean it has got, since
hygiene comes back at a steady pace, so every player sees the same step at the same moment.

## Playing

A bored critter plays at the pieces from the [Play aisle](#play-aisle). Each critter has its
favourites, so a household with a television and a pool table doesn't all crowd round one of them;
if its favourite is full it tries the next. Its card says what it's doing, such as "Watching the
television" or "Playing pool".

- **Television**: the screen comes on with a cartoon while someone watches. A watcher takes a
  sofa, armchair or beanbag facing the screen, close enough to see it, and sits on the floor in
  front of it otherwise.
- **Pool table**: a critter leans over the table with a cue, lines up a shot, then looks up to
  watch the balls roll round the baize.
- **Swimming pool**: a critter steps in over the low front edge and sinks to its shoulders, with
  ripples spreading out round it as it paddles.
- **Fish tanks and terrariums**: a critter stands nose to the glass, its head following the fish
  or the creature inside, and gives a little hop when something catches its eye. While someone
  watches, the fish come to the front glass to look back. Its card says "Watching the fish" or
  "Peering into the terrarium".

With nothing built for fun, a critter goes out into the meadow: some chase the butterflies over the
flower bed, and some wade into the pond at its beach for a swim.

## Sending a critter

You can send a critter to a piece yourself. Click the piece in Live mode, pick who goes, then
what they do there:

| Piece                                           | Button        |
| ----------------------------------------------- | ------------- |
| Television                                      | Watch         |
| Pool table, toy chest                           | Play          |
| Swimming pool                                   | Swim          |
| Fishbowl, fish tank, aquarium                   | Watch         |
| Moss jar, terrarium, vivarium                   | Look          |
| Bed                                             | Nap           |
| Armchair, sofa                                  | Sit           |
| Beanbag                                         | Flop          |
| Shower, bathtub                                 | Shower, Bathe |
| Fridge, freezer, pantry, stove, oven, microwave | Prepare food  |

The critter picked last is ready to go, and you can pick another. It goes once it's free: after the
meal it's making, or, for a critter with an agent, once its agent finishes the task it's on. It
stays until the need is topped up, for twenty minutes at least, and a whole meal when it's sent to
prepare food. Sent to wash, it dries off and brushes its teeth after, as it would anyway. Send it
somewhere else and it goes there instead.

The order is kept with the crib (`cribs/{cribId}/orders/{critterId}`). The critter's runner sets it
off, writing the minute it started and how long it will take, so every player sees it go at once.
If the piece has been put away, or there's nothing it can cook, the runner drops the order.

## Keeping a tank

Click a tank in Live mode to look inside it. Its card shows the tank as it is, with a meter for
each thing it needs and a button to do it:

| Tank      | Needs     | Button          | Fine      | Going      | Neglected |
| --------- | --------- | --------------- | --------- | ---------- | --------- |
| Aquarium  | **Fed**   | Feed the fish   | Full      | Peckish    | Hungry    |
| Aquarium  | **Water** | Clean the tank  | Sparkling | Cloudy     | Murky     |
| Terrarium | **Damp**  | Mist the plants | Dewy      | Drying out | Parched   |
| Terrarium | **Glass** | Wipe the glass  | Spotless  | Smudged    | Grimy     |

Each falls steadily as the meadow's clock runs. Fish want feeding every three days and their water
cleaning every week; a terrarium wants misting every four days and its glass wiping every ten.
The meadow shows how it's kept, too:

- Going hungry, the fish slow down and hang at the surface for food. Just fed, flakes drift down
  and the fish crowd up to them.
- The water clouds, then turns green and murky, with algae on the glass.
- A terrarium drying out yellows, then browns and droops; its snail keeps to its shell and its
  gecko lies low. Just misted, droplets run down the glass.
- Glass nobody wipes gathers smudges.

Anyone in the crib can feed, mist or clean any tank. Nothing goes wrong if nobody does: a
neglected tank only looks it, and critters still enjoy watching.

An aquarium's card also shows its **plants**: what grows in it, with a button to take one out, and
what the crib has at home from the pet shop, with a button to plant it, up to as many as the tank
has room for. Tall plants grow along the back, bushy ones in the middle, moss balls at the front
and lilies float on the water, in the meadow and on the card alike, swaying in the current. A
plant taken out goes back home, to plant in another tank, and so do all of a tank's plants when
it's put away.

What grows in each aquarium is kept with the crib (`cribs/{cribId}/plantings/{furnitureId}`), and
moves a plant in the same write as the crib's pet supplies, so the rules can check that every plant
planted came from home and every one taken out goes back there.

A tank's upkeep is kept with the crib (`cribs/{cribId}/tanks/{furnitureId}`): the meadow minute it
was last tended and the minute it was last cleaned, from which every player works out the same
levels as the clock runs, so nothing is written while nobody tends it. Buying a tank writes it,
freshly kept, in the same write as the piece, and putting the tank away clears it.

## Garden aisle

| Piece        | Price | What it does                                                                        |
| ------------ | ----: | ----------------------------------------------------------------------------------- |
| Potted plant |    10 | **How it's growing**: flowers while something goes well, and wilts while it doesn't |
| Rug          |    15 | Softens a room. Critters walk straight over it                                      |

## Treasures

Treasures are garden ornaments the crib finds as its work goes on, rather than buys. Each turns up
when the crib has done enough tasks, or looked enough work over:

| Treasure      | Turns up with                 | What it is                                    |
| ------------- | ----------------------------- | --------------------------------------------- |
| Watering can  | 1 task done                   | A little terracotta watering can              |
| Garden gnome  | 10 tasks done                 | A gnome in a pointed hat                      |
| Sundial       | 50 tasks done                 | A stone sundial with a brass gnomon           |
| Spyglass      | 1 piece of work looked over   | A brass spyglass on a tripod                  |
| Bird bath     | 10 pieces of work looked over | A stone bird bath, with a bird come to splash |
| Stone lantern | 50 pieces of work looked over | A stone lantern that glows through the night  |

They live in Buy mode's **Treasures** aisle. One the crib has found says **Found**, and goes down
free; one it hasn't shows how far the crib has got, such as **7/10**, and picking it up says
what's left. There's one of each, so a treasure already out says **Out**. Putting one away puts it
back on its shelf, to go out again whenever you like. Critters walk round them; they're for looking
at. Click one in Live mode and its card says what turned it up.

What turns each up is `treasureFinds` in `@cribbit/models`, beside the list of treasures, so the
rules can check a treasure was found before it goes down.

## Where critters go

A working critter's desk is where it works and thinks: writing, reading files and running commands
in its checkout all happen there. When its agent uses one of the [crib's tools](./crib-tools.md) or a
plugin's, the critter walks to the piece that tool is used at, and the tool waits until it's there:
the kanban board to move a card, the calendar for Google Calendar, the letterbox for Gmail. It goes to
the nearest piece of the right kind, or the matching station in the work yard if there's none, and
then back to its desk.

A critter on a break goes to furniture for the need it's seeing to: a bed to nap, a snack table,
something to play with (see [Playing](#playing)), a tea table, or an armchair, sofa or beanbag to get
cosy. Without one, it goes to the
meadow's own place for that need: the picnic table, the nap mats, the butterflies over the flower
bed, the bench, the edge of the pond or the cushions. A hungry critter that can cook goes round the
kitchen instead (see [Cooking](#cooking)), and a grubby one round the bathroom (see
[Washing](#washing)).

The needs are **hunger**, **energy**, **fun**, **social**, **hygiene** and **comfort**. Each runs
from empty to topped up, falls as meadow time passes, and is seen to between tasks, never in the
middle of one.

## Hooks

A hook shows something from outside the crib on a piece, such as today's meetings on the calendar.
A critter's agent wires it up with whatever else it can reach, such as a calendar, an inbox or a
build, and records how, so it can look it up again.

| Piece        | Hook             | Kind  | Where it might come from                                   |
| ------------ | ---------------- | ----- | ---------------------------------------------------------- |
| Calendar     | What's on today  | Text  | Google Calendar, Outlook or Notion                         |
| Letterbox    | Letters waiting  | Count | An inbox such as Gmail or Outlook                          |
| Potted plant | How it's growing | Level | A build's pass rate, or progress towards a goal (0 to 100) |

To wire one up, click the piece in Live mode and ask a critter, or give a critter a task such as
`cribbit "show today's meetings on the calendar"`. The piece's card writes out what each hook shows,
how it was wired and how often it's looked up again: every hour to once a week, or only when asked.
While the critter's terminal runs, it looks the hook up again when it's due. Each look is an
agent's turn, which costs tokens.

For more than a line, or to have it kept current without an agent, show a plugin on the piece
instead: see [Views](./views.md). A view can fill in its piece's hook too.

## Pieces that keep things

The kanban board, filing cabinet and whiteboard keep cards, notes and diagrams for agents. See
[Boards, notes and whiteboards](./boards-notes-and-whiteboards.md).
