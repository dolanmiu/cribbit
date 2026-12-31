# Web app

This is the Firebase Hosting site and the frontend bundled into the desktop app.
Keep Firebase initialization isolated in `src/services`; credentials are supplied
through Vite environment variables and must never be committed.

The web app presents an isometric life-sim POC. `src/IsometricRtsDemo.tsx` only
composes the stage: `src/MeadowScenery` draws the landscape, `src/MeadowCritters`
draws the household walking about it, `src/camera` moves the camera,
`src/InkedPicture` inks the finished picture, and build mode is described
below. Keep this out of shared core UI until another surface needs it.
The scene fills the viewport, and `src/LifeHud` is the one floating life-sim tray
over it. Its critters are sample data stored in the crib and are labelled as
such. Its options button opens `src/LifeHud/OptionsDialog`; the
Plugins page lists the crib's MCP server addresses, the Crib page shows its
name, where it runs (which its owner chooses) and the person's other cribs,
and the People page who is in it, with the owner's invite links. Hosting is open to them only while `Accounts.mayHost` finds the
`hosted` claim on a freshly refreshed token, and the rules check it again.

## Signing in

Signing in is compulsory: `src/App.tsx` shows `src/SignInPage` until someone has
signed in with Google, and only then mounts the meadow. A crib lives in
Firestore and is shared with the people its owner invites, so there is no
signed-out play.

- `src/account/account.ts` is the seam: `Accounts` watches who is signed in and
  signs in or out. `firebaseAccounts` implements it over Firebase Auth (a Google
  popup); tests hand the app `createFakeAccounts()` instead of mocking Auth.
- `useAccount` turns it into page states. While Auth is still restoring a
  session only the meadow shows, so returning visitors never see the card flash.
- Inside the meadow, `useSignedIn()` gives the account, `signOut` and
  `mayHost`; the Options dialog's Account and Crib pages use it.
- `src/notifications` tells of what critters start waiting on (`waitingOn`)
  while the meadow is out of sight, for someone who ticked it on the Account
  page (`NotifySetting`), kept per device in `localStorage`. It uses the web's
  `Notification`, which the desktop app's notification plugin stands in for
  in its window, without closing or clicks.
- `privacy.html` (at `/privacy`) is the privacy page, plain HTML with no script,
  built beside the app. Keep it true: change it with whatever it describes.
- `src/ConnectPage` (at `/connect`) signs the terminal and the desktop app in.
  Each opens it with the port it listens on and a one-off code, and the desktop
  adds `app=desktop` so the page names it (`appRequest.ts`); the person presses
  Connect, `Accounts.googleIdToken` signs in with Google again, and the page
  posts the ID token to `127.0.0.1` as a form. It validates the port and code
  and never posts anywhere else. Both it and the sign-in page speak through
  `src/MeadowBackdrop/MeadowCard`, the card over the still meadow.
- Every `Canvas` sits inside a `SceneBoundary` (`src/SceneBoundary`), so a
  browser that can't make a WebGL context loses the meadow, not the app:
  without it React would unmount everything, sign-in included.
- A build with no `VITE_FIREBASE_*` values renders the sign-in page with signing
  in unavailable. Set `VITE_FIREBASE_EMULATORS=true` to use the local Auth
  emulator instead of the real project.
- The desktop app wraps this build, but Google refuses sign-in inside embedded
  webviews. `src/desktop` is the one place that knows about Tauri. In
  `desktopApp.ts`, in the desktop window `Main.tsx` hands `createFirebaseAccounts` a
  `createBrowserSignIn`, which borrows an ID token through the browser (see
  `packages/apps/desktop`), and `Accounts.signsInThrough` becomes `"browser"`,
  so the sign-in page says to finish there and offers to reopen it.
- `src/services/webAddress.ts` gives the web app's public address: the
  desktop build's `VITE_PUNKTOWN_WEB_URL`, otherwise the page's own origin. Use
  it, not `window.location.origin`, for any link meant to open elsewhere, such
  as invite links.

## People and their cribs

Someone can be in several cribs: their own, founded at their uid, and any they
were invited into. `src/CribChooser` decides which is open, under the account:

- `src/people/people.ts` is the seam for who is in which crib: listing
  someone's cribs (`listCribs` from `@punktown/crib`), reading and joining an
  invite, opening, listing and withdrawing invites, and removing a member.
  `firestorePeople` implements it; tests use `createFakePeople()`.
- An invite link is `/join/<code>` (`src/people/inviteLinks.ts`); the code is
  128 random bits and the invite's whole secret. `App` reads it from the path,
  the sign-in page says they're invited, and `CribChooser/JoinPage` asks before
  anything opens. Answering it takes the code out of the address.
- `CribChooser` remembers the crib chosen last in `localStorage`
  (`rememberedCrib`), and `CribStore.openCrib` opens it while they're still in
  it, otherwise the one they own, or else the one they joined first. Each
  opening remounts `CribGate`, so nothing of one crib lingers in the next.
- `useCribChoice()` hands `openCrib`, `foundCrib`, `leaveCrib`, `renameCrib`
  and the people seam to the Options pages without threading them through the
  stage. Leaving unmounts the meadow first (`Leaving`), so the tab's runner is
  removed while its person may still remove it, then deletes the membership.
- When the crib's listeners fail, `useCrib` asks whether they're still in it,
  to tell being taken out (`gone`) from a dropped connection.
- The crib's `members` come with the snapshot; only the owner's People page
  lists invites, since only the owner may.

## The crib in Firestore

Once someone is signed in, `src/CribChooser/CribGate` opens the chosen crib and
only then shows the stage, so the meadow only ever draws a crib Firestore has
reported. Every change goes back to Firestore and returns through its
listeners, for every player in the crib at once.

- `src/crib/cribStore.ts` is the seam: `CribStore` opens, watches and writes
  a crib, and `CribSnapshot` (`cribSnapshot.ts`) is the crib as the meadow
  sees it. `firestore/` implements it over the documents in `@punktown/models`; tests use
  `createFakeCribs()` or `sampleCrib()` instead.
- Someone's first crib is founded at their own uid in one batch (crib, owner
  membership, plan, the sample household and their tasks), so two tabs racing
  to found it can only make one.
- The clock and needs are snapshots plus the time they were taken.
  `householdAt` replays the stored needs to the shared clock's current minute
  (with `needsAt` and `minuteAt` from `@punktown/crib`), so every player sees
  the same meadow and nothing is written as time passes. Needs count meadow
  minutes, so changing speed writes only the clock. A critter's task is the
  first in its queue (`currentTask`, from `@punktown/core/domain`, which the
  extension shares).
- A local crib is run by the computers of everyone in it (see
  `packages/docs/docs/running-a-town.md`). How a crib runs lives in
  `@punktown/crib`, shared with every other kind of runner: `CribSnapshot` is
  its `RunningCrib` (with its pets and pet supplies) plus the plan and what's
  planted in the aquariums, and
  `firestoreCribStore` builds on its `watchRunningCrib` and
  `createRunnerWrites`, following it all in `followCrib`. `src/crib/runner` holds only
  what is the web app's own: `useCribRunner` makes each open tab a runner (with no
  home, so it only runs critters with none) that carries out `runnerDuties`
  through the shared `createDutyPerformer`, and `whereCrittersRun` says where
  each critter runs on the Crib page, including in someone's terminal. A hosted
  crib runs on PunkTown's servers, so tabs only watch it.
- Build mode works on the stored plan: each gesture shows at once and is
  replayed on the stored plan in a transaction (`rebaseEdit`), which then comes
  back as the plan. A gesture another player made impossible changes nothing.
- The crib is opened with a collection-group query on `members`, which needs
  the index in `packages/firestore-rules/firestore.indexes.json` in production.
- `npm run emulators` from the root runs Auth and Firestore locally with the
  built rules; pair it with `VITE_FIREBASE_EMULATORS=true`.
  `VITE_FIREBASE_AUTH_EMULATOR_HOST` and `VITE_FIRESTORE_EMULATOR_HOST` point
  it at emulators on other ports.
- `npm run build:e2e` builds the app into `dist-e2e` for the end-to-end stack
  (`packages/e2e`), from `.env.e2e`: its `demo-punktown` project and the
  stack's emulators on 9280 and 8280. That file holds no secrets, so it's the
  one env file committed. The e2e suite finds things the way people do, by
  role and name, so renaming a button or a landmark such as `Meadow controls`
  means updating `packages/e2e` too.

## Checkouts in the desktop app

The desktop app runs the critters of checkouts on its computer, as the
terminal does (see `packages/docs/docs/running-a-town.md`).

- `src/checkouts/thisComputer.ts` is the seam: `ThisComputer` finds the
  computer's id, asks for a checkout, runs an agent's task and hosts the
  crib's tools for it.
  `src/desktop/desktopComputer.ts` implements it over the Rust side, and
  `Main.tsx` hands it in as the backend's `computer` only in the desktop
  window; a browser tab has none, so nothing here runs. Tests use a fake.
  `src/desktop/agentProcess.ts` runs a task over ACP with the agent the Rust
  side started, and is loaded only when a task first runs, so the ACP client
  never reaches a browser tab's bundle. `src/desktop/cribToolsHost.ts` hosts
  the crib's tools (`@punktown/crib/tools`) in the window, as the terminal
  hosts them: the Rust side opens a door for the bridge each agent starts and
  passes its lines here, and each agent that connects gets its own MCP
  server over a `lineTransport`. It too loads only when a checkout runs.
- `ComputerCheckouts` wraps the meadow in `CribGate` when there is a
  computer. It keeps the checkouts' folders and crews on this computer for
  each person and crib (`rememberedCheckouts`, with the agent chosen), works
  out each checkout's critter with `checkoutCritter` from `@punktown/crib`,
  and runs each through `useCheckoutRunner`: a `desktop` runner offering the
  checkout's home with room for its crew (`crewOf`), which moves each critter
  in (`CribStore.moveIn`), does its duties and works through each one's
  tasks with `startCrewmate`, as the terminal does, with the crib's tools
  hosted for its agent while it runs; the crew past the checkout's own
  critter, and work asking for a pull request, go to worktrees kept by
  `worktreesOf` through the desktop's `Machine`. A folder is never written
  to the crib.
- `CheckoutsContext` hands the list, what each agent is doing and the agent
  choice to the Crib page's `HereCheckouts`, which a browser tab leaves out,
  and this computer's plugin sign-ins (`src/desktop/desktopPlugins.ts`) to
  the Plugins page's `PluginSignIn`, which signs in through the person's
  browser as the terminal does.

## Critters and their needs

A critter is an agent as it lives in the meadow: core's `AgentSummary` plus a
species, a task and life-sim needs. "Agent" stays the word for the AI agent
itself (core, the CLI and the docs); "critter" is its resident in the meadow.

- The needs themselves live in `@punktown/crib`, since every runner replays
  them: `needSpecs` describes the six as data, and `passMinute` steps one
  critter's needs by a meadow minute. `src/critters` is the meadow's view of
  them: `needViews` derives a bar's colour band and the mood line.
- `src/meadowLife` holds the meadow clock and the household in one state, so the
  clock's speed (pause, play, fast) sets the pace of every need. `useMeadowLife`
  works the meadow out from the stored crib and runs the single timer between
  changes; `MeadowClock` only displays it.
- `src/LifeHud/CritterCard` raises the selected critter over the tray in Live
  mode, as `BuildPalette` does in Build mode: its needs (`NeedsPanel`), its
  tasks (`TasksPanel`), where anyone in the crib can queue work for it or take
  back a task no agent has started, or when it works (`SchedulePanel`), which
  its own person sets in plain words and its agent turns into shifts.
  Under that, `FreeWillPanel` sets how many calls a day its agent may make for
  itself, and lists what it chose lately. `MemoryPanel` shows what it remembers
  between tasks, as its agent wrote it, and lets its own person change it.
  `whyNotDirect` says why someone else can't change any of these, or who it is
  (`BriefLine`). `taskList` decides which tasks it lists, and says how a job
  shared out stands, with its parts under it (`TaskLine`).
  Above every tab it asks what the critter's agent is asking, then brings the
  earliest of its finished work to look over (`ReviewPrompt`, with the
  keepsakes that task left); work sent back is queued first for the same
  critter (`firstOrder`) by `CribGate`'s `reviewTask`.
  The tray owns the selection, so `CritterRoster` and the card always agree on
  who is in view. A piece clicked in the meadow pops up `src/LifeHud/PieceCard`
  in the critter card's place (`IsometricRtsDemo` holds which, and choosing a
  critter closes it), what it holds written out in full. A calendar,
  letterbox or potted plant shows its hook as a face of its own
  (`CalendarFace`, `LetterboxFace`, `PlantFace`, by `hookFaces`); any other
  hook is a slip (`HookItem`), each worded by `pieceHooks`. Under
  either, `HookWiring` says how it was wired and has buttons that queue a
  critter's agent the task to wire it up. A kanban board shows its columns
  (`BoardView`), a filing cabinet its notes (`NotesView`) and a whiteboard its
  diagrams (`WhiteboardView`). A piece with a view of a plugin
  (`CribSnapshot.views`) shows that in place of its hooks (`PieceView`, loaded
  only then, with core's view kit): it follows the view's reading while it's
  open, `viewStanding` says how it's doing, and refreshing goes through
  `OpenCrib.views` to the computer that reads it. One without offers to show a
  plugin (`ShowPlugin`), which queues a critter's agent the task. Every piece ends with what it is
  (`PieceAbout`, its lines from `pieceFacts`): what it's for, who's in it now
  (`MeadowCritters` reports who sits where through `onUsers`), and what it's
  worth or what turned a treasure up. The meadow's calendar and plant share
  `src/furniture/calendarPage` and `plantGrowth` with the card, so both say
  the same. Both cards share their shell, header and slips,
  `hudCard.css`. A flower clicked in
  the garden raises `src/LifeHud/FlowerCard` the same way: the finished task
  and each keepsake its agent left (`src/LifeHud/KeepsakeItem`, shared with the
  critter card), a web one as a link (only ever `http` or `https`) and a file
  as a path to copy. The roster
  flags any critter running low on a need it isn't tending yet (`findUnmetNeed`)
  with a thought bubble, so the household reads at a glance. Whoever heads a team
  comes first in it with a crown (`teamHeads`, `headsFirst`), and the first in the
  roster is who the tray opens on.
- Critters walk the meadow by their status, their needs and the clock, so
  every player sees the same and nothing is written as they walk.
  `src/critters/places` says where each goes (`critterPlaces`: its desk while
  working, or where its runner sent it to use one of its agent's tools (the
  critter's `errand`, at the piece `workingAt` or the yard's own fitting,
  walked by `arrivingIn` so it's there as the tool starts); the front of the village
  when it needs you, or, behind those, when done with work to look over, with
  `NeedsYouCue` over it in red or a still blue; a piece or the spot
  for the need it's seeing to on a break; wandering about when done). Built furniture comes first:
  `furnishedHome` turns the crib's pieces into seats in the meadow (from the
  catalogue's `seats`, leaving out any a critter can't reach) and the ground
  they cover, which resting and waiting critters keep off. `yardOf` finds
  the desks, the task board, the out-tray, the stations (the yard's
  bookshelf, filing cabinet, workbench and letterbox, where tools are used
  when the household has no piece for them) and the place for each need a plot
  each on whatever land there is. The HUD names the tool, or the activity at its desk, in place of
  "Working", and `ChatBubbles` says why a tool didn't work over its critter's
  head (`errand.problem`). `MeadowCritters` replays each critter's needs to the clock's
  minute every second to see who is on a break.
  `src/critters/trips` turns the queue moving on into calls on the way
  (`stopsAfter`: the tray for a task that ended, the board for one that
  began), which the meadow sees as they happen rather than stores.
  The yard, the stations, the break spots and the walking itself are in
  `@punktown/crib/ground`, and `src/critters/walking` is what a critter does:
  `planJourney`/`journeyAt` walk it through its targets along `findPath`
  routes over `meadowGrounds`, around whatever `cribBlockers` finds (walls,
  furniture, the yard, and the shore, which is only crossed where there's no
  way on land), and
  `postureAt` gives each pose its small moments. `src/MeadowCritters` draws
  them, moving each in `useFrame` from refs so walking never re-renders React,
  and honours reduced motion.

## Buy mode

Buy mode furnishes the crib. Each piece is a document of its own in the
crib's `furniture` collection, and the catalogue of what can be placed
(`furnitureSpecs`: names, sizes, which sides critters walk round, what each
is for and its hooks) lives in `@punktown/crib`, since agents read it too.
Hooks are what a piece shows from outside the crib, such as a calendar's
events for today. Agents write them through the terminal's MCP server, and
the crib's `hooks` collection brings them to the snapshot (`hooks`), whose
values each piece is drawn with (`FurnitureModel`'s `shows`).

Furniture costs acorns, which a crib earns as its tasks are done. The purse
(`cribs/{cribId}/purses/main`) comes with the snapshot as `purse`, holding the
starting acorns until the crib's first change writes it; prices are
`furniturePrices` in `@punktown/models`, so the rules can charge them. Putting
a piece down pays in the same batch (`placeFurniture`, with the purse the
player last saw), putting one away refunds it (`removePiece` in
`@punktown/crib`), and the purse helpers in `@punktown/crib` say how either
moves the count. `answerQuestion` in `@punktown/crib/firestore` earns for a
sample critter's task, since answering is the whole of that work.

Treasures are found, not bought. The tallies (`cribs/{cribId}/tallies/main`)
come with the snapshot as `tallies`, held back like the purse so the meadow
never takes the first it hears for treasures just found. A treasure is placed
under its own kind as its id (`CribGate`), with no purse write; `buyMode`
holds back one the crib hasn't found (`not found yet`) or already has out
(`already out`), and `useFoundTreasure` has the tray say who found what as
the tallies cross a milestone.

Groceries are bought online, from the tray's basket button
(`LifeHud/ShopButtons`, which opens one shop at a time): `src/LifeHud/GroceryShop`
is the crib's grocery shop, an aisle at a time (`grocerySpecs` in
`@punktown/crib`), with a basket that only checks out with
room for everything (`RoomMeters`) and the acorns to pay (`orderHitches`).
`shopWords` says what it says. Every shop is built from `LifeHud/Shop`: the
dialog (`Shop`), a tile (`ShopTile`) and the basket's sums (`Receipt`), so a
new shop brings only its catalogue and words. The larder (`cribs/{cribId}/larder`, one
document per grocery) comes with the running crib as `larder`, since runners
cook from it, and `orderGroceries` delivers it a grocery at a time, each paid for by
its own write. A fridge, freezer or pantry's card opens it up
(`PieceCard/LarderFace`) to show what's on its shelves (`larderByPiece`), with
a button into the shop.

The pet shop, behind the tray's paw button, is `LifeHud/PetShop`: Pondweed &
Paws, the same dialog with cats and dogs to adopt, their food and toys, and
aquatic plants (`petSupplySpecs`). Its Cats & dogs aisle has a tile for each
coat (`AdoptTile`) and the adoption form in the receipt's place (`Adoption`);
`adoptPet` brings the pet home (`cribs/{cribId}/pets`), paid for in the same
write. `buyPetSupplies` brings a basket home
(`cribs/{cribId}/petSupplies/main`) paid for in the same write.
`PetSupplyIcon` draws every supply, and `PetIcon` a cat's or dog's face.

The crib's pets go about the home on their own (`MeadowCritters/MeadowPets`):
`pets/petPlaces` picks the spots they haunt near the middle of the furniture,
on dry land clear of furniture, walls and the yard (`petHaunts`), and
where each goes for what `petDoingAt` says it's doing (`petPlaces`).
`WalkingPet` trots there round the same blockers as the critters and holds a
pose (`petPosture`): sitting, eating over its bowl, waiting by an empty one,
pouncing about its toy, or napping on its side. Clicking one in Live opens
`LifeHud/PetCard`: its needs as the critters' bars (`needMeter.css`, shared),
what the crib has in for it, and a rename. An aquarium's
card plants them (`PieceCard/Planting`): what grows in it, each with a button
to take it out, and what's at home, each with one to plant it, as many as it
has room for (`plantRoomOf`), with a button to the pet shop. `plant` and
`takeOutPlant` move one between home and the tank's planting
(`cribs/{cribId}/plantings/{furnitureId}`).

Critters cook for themselves: a runner starts a hungry critter's meal
(`cribs/{cribId}/meals`, with its critter), and every player replays it from
the clock. `critters/places/kitchenPlaces` says which step a critter is at
(`cookingAt`), the pose it does it in and what it carries there; `critterPlaces`
sends it to a free piece for that step, or what will do instead (`stepsFor`:
the counter to eat standing up or wash up), and to the picnic table when the
crib has none. `WalkingCritter/HeldFood` is what it carries on its way, and
a step the clock moves it on from before it gets there it still calls at on
the way to the next (`endNotReached`), since a step lasts only a few seconds.

Critters wash the same way, with nothing stored: `bathStageOf` (in
`@punktown/crib`) says from a critter's hygiene whether it's washing, drying
off or brushing its teeth, and `critters/places/bathPlaces` sends it to the
shower or the bath it would rather, the towel rail and the basin, or what
will do instead, and to the sea with nothing free. `MeadowCritters/BathTime`
draws the spray, suds and steam about a critter washing, from the moment alone
(`bathMotion`). The blur over a critter in the water is on the page
(`BathBlurs`), since only the page can blur what's behind it, one ready for
each critter; `MeadowCritters/BlurAnchors` shows and sizes it each frame, as
`SpeechAnchors` does a bubble. `WalkingCritter/HeldKit` is the towel,
toothbrush or pool cue it takes up once there, and `WalkingCritter/Freshness`
the stink or sparkles of how clean it is (`auraOf`). A critter's card and the
terminal say what it's doing alike (`activityOf` in `@punktown/crib`).

Critters play the same way: `critters/places/funPlaces` sends a bored critter
to its favourite piece for fun (`funOrder`), a television's watchers to a
comfy seat facing the screen first, and `needPlaces` sends it for a swim in the sea
(the yard's `swimming`) or after the
butterflies with nothing built. The television's cartoon and the pool table's
rolling balls run only while someone's there, and hold still for less motion
(`FurnitureModel/heldStill`). `MeadowCritters/PlayTime` draws a swimmer's
ripples and splashes on the water (`swimMotion`), shown once it's there, as
a wash is (`MeadowCritters/ArrivedAt`). At a fish tank or terrarium a critter
gazes in (the `gaze` pose). `FurnitureModel/TankPieces` draws the tanks: fish
that swim in `useFrame` (`Swimmers`), a snail, gecko or ladybird
(`Crawlers`), and how kept each looks (`tankLook`): banded, so the meadow
works out every tank's look once a tick (`furniture/tankLooks`) and only
redraws one that looks different. A tank's card (`PieceCard/TankFace`) draws
it as an SVG with a meter and a button for each care, which `keepTank`
writes (`cribs/{cribId}/tanks/{furnitureId}`); buying a tank writes it
freshly kept in the same batch as the piece. What's planted is part of its
look: `TankPieces/AquaticPlants` grows each plant in the meadow at its spot
(`placedPlants`, through the tank's `plantSpots`), and
`AquariumView/CardPlants` draws the same on the card.

A piece's card can send a critter to it (`PieceCard/Errands`): who goes, the
critter picked last unless another is, then a button for each errand
(`errandsAt`), such as "Watch" or "Prepare food". `sendCritter` writes the
order (`cribs/{cribId}/orders/{critterId}`), the critter's runner sets it off
once it's free, and `critterPlaces` sends it to the piece while it's under way
(`orderedPieceAt`). The card says whether it has come yet, or what it's
waiting for (`errandNote`).
`chats/tableTalk` has critters sat at the same dining table talk over their
meal, a line at a time from the real clock, shown with the agents' chats in
`ChatBubbles`. The card's lede says the step (`mealActivity` in
`@punktown/crib`).

- `src/furniture` is browser-free, over `@punktown/crib/ground`, whose
  `footprintOf` works out the square-cornered ground a piece covers (pieces turn a quarter at a time), `furnitureFit`
  says why a piece can't go somewhere (off the land, on a floor with no way up,
  across a wall, on the stairs, on another piece), and `buyMode` is Buy mode as
  one pure step function over `BuyEvent`s, giving the next state and any write,
  a floor at a time (`floorOf`). A new piece the crib
  can't pay for is one more hitch (`short of acorns`), so it won't go down,
  and the note says how many acorns it needs. `useBuyMode` wires it to
  the stored crib; `furnitureBlockers` turns standing pieces into edges
  critters walk round, leaving a bed or armchair open at the front.
- Critters and all their things are modelled and measured larger than they
  stand. Wrap whatever draws one in a group with `scale={householdScale}` (from
  `@punktown/crib/ground`), and keep the numbers inside it as modelled. Places
  in the world, such as a seat or a `YardFitting`, come from the crib to scale
  already.
- `src/FurnitureModel` draws each piece through `Paint`, so `PaintAs` can make
  any of them Buy mode's ghost. The work yard's stations are the same models.
  `Calendar` draws its page on a canvas (`usePageTexture`); the test DOM has
  no canvas, so its tests stub `getContext` and read the page's name.
- `src/MeadowCritters/Furnishings` stands the pieces in the scene in every
  mode, showing which are in use. Clicking a piece (`onPiece`) picks it up in
  Buy mode or opens its card in Live, and the piece whose card is open stands
  in a `ChosenRing`.
  It's drawn with the critters, since only they know who's using what. `src/BuyLayer` adds the ground
  picker and the ghost while Buy mode is open. `src/GroundPicker` is shared
  with build mode.
- `src/LifeHud/BuyPalette` is the catalogue in the tray, an aisle at a time,
  with each piece's price, or for a treasure whether it's found, out, or how
  far the crib has got (`shelfTag`). `src/FurnitureModel/Treasures` draws
  the treasures. `src/LifeHud/Purse` keeps the crib's acorns
  beside pause and play, floating each rise up beside the count.

## The garden

Finished work blooms in a raised bed on a plot the yard finds it (`garden`). `src/garden` is browser-free: `gardenFlowers` turns
the tasks done in the last `bloomDays` into flowers, each in the patch its
task's id points to (older flowers choose first, so none moves as new ones
come up), with the keepsakes its agent left (the crib's `keepsakes`, in the
snapshot). `src/TaskGarden` draws the bed and its flowers, a paper tag on
those with a keepsake, and opens a flower's card in Live. It reads the time
through `src/useWallClock`, shared with `MeadowCritters`.

## Chats

Critters' agents chat on the bench, a line at a time, each written by the
terminal running its critter (see `packages/docs/docs/running-a-town.md`);
the meadow only shows them, from the crib's `chats` in the snapshot.
`src/chats/speech.ts` is browser-free: `speechOf` says what's said over whose
head (the last line over its speaker, a thought over whoever speaks next),
and `chattingAt` who is in a chat going on, which `critterPlaces` sends to
the bench if it has nothing else to do. `src/ChatBubbles` draws the bubbles
as paper on the page, so the words read at any zoom, and
`src/MeadowCritters/SpeechAnchors` keeps each over its critter's head every
frame, leaning two close together apart (`bubbleLean`). A critter that has
just chosen what to do with its own time has its thought in one too, for
`thoughtMs` (`src/freeWill/thoughts.ts`), behind anything said.

## Asking each other

A critter whose agent asks another's something walks to its desk on an errand
like any other, with no piece and no yard fitting (`poseOn` has it chat).
Everything else follows from the crib's `consults` in the snapshot:
`src/consults/consultSpeech.ts` says what's over whose head (`consultSpeech`:
the question and a thought, then the answer for `answerLingerMs`) and who is
at whose desk (`visitorsAt`), which `critterPlaces` brings to its desk and
turns to its visitor. `ChatBubbles` puts it ahead of chats and table talk,
behind a tool that didn't work. `LifeHud/CritterCard/ConsultNote` keeps the
latest exchange on both critters' cards for an hour, whole.

## Who works for whom

`src/LifeHud/OrgChart` draws the crib's `hires` as an org chart, behind a
button of its own in the tray. `chartLayout` works out where everyone stands
from the hires alone, as `spread` untangles each row, so nothing about the
chart is stored and nobody arranges it. A critter picked there is the one
picked in the tray. `CritterTeam` beside it has the jobs in full, what an
offer waits on (`hireWords`), the work going down each now (`workBetween`,
which turns its line green too) and the form to offer another, and
`CritterCard/TeamLine` says who a critter works with on its card.

## Scene

The look is Townscaper's, gone solarpunk: an inked village in a mirrored sea.
`DESIGN.md` says what it should look like; this is how it's made.

- `src/punk` is the kind of punk a town is. A `PunkStyle` is all data: the
  paints, the materials' colours, broad daylight, and how often a town does each
  thing it does by itself (`habits`: turf roofs, panels, domes, wind wheels).
  `solarpunk` is the only one, and `townStyle` says it's the one in force. For
  another, write a second `PunkStyle` and point `townStyle` at it. Code in
  `src/town` reads `paintLooks`, `townColours` and `townHabits` from
  `town/look/paints`, and never names a colour or a style itself. A habit at 0
  turns its rule off; a part no style has yet is a new rule, with a habit of its
  own. Nothing about the style is stored with a town.

- `src/InkedPicture` takes over drawing each canvas. It draws the scene to a
  picture with its depths, then inks the edges, mirrors the village in the sea
  and washes the colours from those two alone. Nothing in the scene opts in, so
  don't outline a model by hand. It finds the sea by its height
  (`sceneLevels.sea`), so nothing else may lie flat at that level.
  `InkedPicture/finish` holds how carefully it draws: a computer that can't
  keep up gets a plainer finish, and one with no graphics card starts at the
  plainest, as the browsers of the end-to-end suite do. Weigh anything new in
  the scene there too, in processor time per frame, or that suite times out.
- `src/PatternMaterial` is a toon material with a pattern worked out in its
  shader (brick, paving, planks, grass), in world units and with no textures.
  Patterns laid `on: "uv"` need a geometry whose UVs are in world units, as
  `src/ribbon` builds.
- `src/MeadowScenery` is what's there before anyone builds: the light, the sky,
  the sea and the gulls. `Daylight` gives the whole scene its sky and haze, so
  it must stay outside any group. `Sea/shoreField` draws how far every bit of
  sea is from whatever stands in it, which the foam and the shallows follow.
- `src/camera` is the camera as an `Orbit` (what it looks at, its turn, tilt and
  distance). `orbit` is the pure maths, `useOrbitCamera` turns the pointer,
  wheel and keys into a goal held in a ref, and `CameraRig` eases towards it
  each frame. `useCloseUp` brings it nearer to a critter someone chose, going
  round whatever `building/pick/inSight` finds in the way. Dragging turns the view, so anything to press in the scene takes
  its handlers from `pressHandlers`, which waits for a click that didn't slip.

## Build mode

Building is declarative, as in Townscaper and Tiny Glade: a click says where
something goes, and everything about how it looks is worked out. Only what
people ask for is stored (`HomePlan`'s `town`: land, paths, and blocks with a
shape and a paint, by plot and storey), so anything new a building does is a
rule in `src/town`, never a field in the plan. It's layered so that the logic
is pure and the scene is a thin event source:

- What the ground is lives in `@punktown/crib/ground`, since every runner can
  work out a walk over it: the fixed grid of plots (`meadowGrid`), the town
  read off a stored plan, which blocks join (`isJoined`, `housesOf`), where the
  doors are (`doorwaysOf`), and the walls critters walk round (`standingPlan`).
- `src/building` changes a plan. `homeAction` is every stroke as data and
  `actOnHome` carries one out, on this player's plan at once and on the stored
  one in a transaction. `homeChange` is what a stroke did, entry by entry, so
  undo (`useBuildHistory`) puts back only what nobody else has touched.
- `src/building/pick` finds what's under the pointer by following the line of
  sight through the plan (`pickTarget`), not the drawn models, so a flower box
  never changes what a click means. Land is storey -1 (`landStorey`), so "on top
  of" and "next door to" (`nextTo`) work alike for sea, land and houses.
- `src/building/tools` is build mode as one pure reducer over `BuildEvent`s.
  `stroke` says what a tool does where it starts and on every plot it's drawn
  over, `buildView` what shows (`shownHome`, `ghostOf`) and the status line
  (`describeBuild`). `useBuildMode` wires it to React and to the crib.
- `src/building/sounds` is the pop of each block, from what changed
  (`soundsBetween`).
- `src/town` turns a town into buildings, with no Three.js: `planTown` gives
  each with a `key` of everything its look depends on, so only those near a
  change are raised again, and `raise` draws it onto `sheets` of faces, one to a
  material. `outline` and `walls/wallLines` find the runs of wall,
  `walls/facades` what's fitted where, `walls/timbered` which storeys are
  timber, `walls/arches` what holds things up, `roofs/roofLattice` the shape of
  a roof from its outline, `roofs/roofCover` what it's laid with, `roofs/dormers`
  the windows up through it, `roofs/solarPanels` which slopes face the sun
  (`sunStands`), `roofs/masts` what turns or flies from the top, `rounds`
  the towers, `land` the shore and piers, and `trimmings` what's hung and
  planted about. Anything that looks chosen comes from `chanceOf` a plot's own
  name, never `Math.random`, or two screens would show different towns.
- `src/TownHouses` draws them. `landings` remembers when each block landed, for
  the shader to spring it up (`townMaterials`), and `HouseWatch` says which
  houses are open to look in and at which floor (`openHouses`), kept outside
  React. One floor at a time, since another whole one over it would hide it.
  `floorsInView` tells everything indoors whether its floor is drawn, and
  whether it can be pressed; anything new that stands in houses asks it. Each
  house says how far it has got (`reached`), so what's upstairs waits for its
  floor to come out rather than hanging in the air ahead of it.
  `building/pick/pointedFloor` is which floor the pointer's on, going by what's
  left standing, so a floor doesn't change under a pointer that's keeping still.
- `src/TownHouses/cutaway.ts` opens a house, all in the shaders, from how far
  open it is (`Cut`). The cut is a height for every place on the ground
  (`cutAt`), so everything agrees where it is, and as a house opens it comes
  down from the front of it to the back. Walls, floors and roofs (`solid`
  faces) are left out over it pixel by pixel. Anything fitted to one is pressed
  down to it once it has settled, so it keeps a top, and goes when its `foot` is
  over it. The tops of cut walls are real faces, on the `cut` sheet
  (`town/walls/cutTops`), lifted to the cut and drawn only while a house is
  open. Whatever raises part of a wall first says how it runs
  (`sheets.wall(site.wallRun(…))`): which way it looks, how high it stands, and
  what it meets at each end, for the cut to come down by. One wall has one run
  for all its storeys, from the lowest it stands on (`standingAt`), and what it
  meets can differ by floor, so the runs go to the shaders as a table
  (`wallTable`) with a row each. A wall shows only while the floor it goes up
  from is open or lower, each storey with a ledge of its floor
  (`town/walls/ledges`). Whole floors, their wells and the stairs
  (`town/floors`) belong to a floor (`onFloor`) rather than a wall. Backs of faces show only as linings
  while a cut is passing, so anything a neighbour used to hide needs a face of
  its own (`partyEnds`, `partyGable`), or opening that neighbour leaves a hole.
- `src/Structures` draws walls drawn by hand, from before building was by the
  block (`drawn`). Nothing adds to them; Remove takes them down.
- `src/BuildLayer` adds the lines between plots, the ghost of the next click and
  the ground picker, only while building.
- `navigation` in `@punktown/crib/ground` is path-finding. Walls run at any angle, so the
  ground is sampled as a fine grid of nav cells and a step is blocked when it
  crosses a wall. `findPath` walks straight where it can, and otherwise runs A*
  over the cells' neighbours and pulls the path taut into a few straight legs.
  Critters walk the whole meadow, so a search sorts the blockers into buckets
  first (`indexBlockers`) and keeps its open cells on a heap (`visitQueue`).

Test scene components with `@react-three/test-renderer`, querying with the
predicates in `src/sceneQueries.test-utils.ts`.

Run `npm run dev --workspace @punktown/web` from the repository root for local
development.

`src/theme.css` imports `@punktown/core/almanac.css`, which maps `DESIGN.md` onto
the shadcn theme, so shadcn components follow Almanac's colours, type and
corners, here and in the extension's popup. Update it and `DESIGN.md` together
when the design system changes, and take every colour from its tokens. In the
tray, `hudCard.css` holds what every raised card shares (`.hud-card`, the navy
`.hud-head` across anything someone opened, `.hud-slip`) and `hudSegments.css`
the strip one view, person or aisle is picked from. The critter portrait, the
question prompt and the task form come from `@punktown/core/ui/critters`, shared
with the popup; their places in the tray (widths, the card around them) stay
in this app's stylesheets.
