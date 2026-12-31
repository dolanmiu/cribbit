# Crib

`@punktown/crib` is how a crib runs, shared by every computer that runs one: a
browser tab of the web app, the terminal app, the desktop app and PunkTown's
servers. They all work out the same answers
from the same crib, so this logic lives once, here. See
`packages/docs/docs/running-a-town.md` for the design.

It must stay free of browser APIs, React and Three.js, so the CLI and a
server can import it. It depends only on `@punktown/models`, Firebase's
JavaScript SDK, the ACP SDK and the MCP server SDK (with `zod` for its
tools' inputs), which all run in Node as well as the browser, and on Web
Crypto, which both have too.

## Layout

- `runningCrib.ts` is the crib as a runner sees it (`RunningCrib`): the clock,
  runners, critters with the runner holding each, and the task queue. The web
  app's `CribSnapshot` adds what the meadow draws, such as the plan.
- `clock.ts` reads the shared clock: `minuteAt` works out the meadow minute
  from when it was set, and stops it `clockLapseSeconds` after it was last
  kept.
- `needs/` is the life-sim. `needs.ts` describes the six needs as data,
  `passMinute` steps them by one meadow minute, and `needsAt` replays stored
  needs to any minute. It is deterministic, so every player replaying the same
  snapshot sees the same needs. `Breaks` says when a critter may go off to see
  to a need: a critter with an agent (`breaksOf`, by its home) only between
  tasks, and one without whenever it likes; every replay passes it. A
  critter's meal is replayed with it: hunger holds while it's being made and
  fills as it's eaten, and the critter sees to hunger until it's washed up.
  So is its order (`orders/order.ts`): while it's under way it sees to the
  need it was sent for, a meal first (`orderedNeedAt`). `critterNeedsAt`
  replays a critter with everything it carries. `needs/fun.ts` says what a
  critter does for fun (`Pastime`): its favourite of the pieces for fun
  (`funOrder`, from its id), or swimming in the sea or chasing butterflies
  with none (`outdoorPastime`). `needs/doing.ts` says what a critter is doing
  in words (`activityOf`): a meal's step, its wash, its pastime, or what it
  was sent to do, for the web app and the terminal alike.
- `runner/` shares the work out. `assignCritters` says which live runner runs
  each critter, and `runnerDuties` turns the crib into data duties for one
  runner, among them `cook`, which starts a hungry critter's meal when the
  larder and the kitchen allow one, and `setOff`, which starts what someone
  sent a critter to do once it's free (`dropOrder` when it can't be done).
  `createDutyPerformer` carries them out by the server's time, which
  `measureClockDrift` measures from the runner's own beats. `taskQueue` reads a critter's queue (`nextTask`, which passes over a
  task still waiting for others' work, by `awaitedBy`, `strandedTasks`,
  `nextOrder`) and works out a `statusChange`, which starts a break the moment
  a task ends if a need is low; `onBreak` says whether that break still holds
  up the next task. `openQuestion` is what a critter asks while an answer can
  still reach it (its runner is live), and `waitingCount` counts the critters
  asking or with work to look over, for the extension's toolbar. `reviews`
  says which finished work awaits a review (`awaitsReview`, `workToReview`),
  where work sent back goes in the queue (`firstOrder`) and what a task's report
  is (`reportOf`, cut to `limits.report`). `taskPrompt` is what a task's agent
  is asked (`promptFor`): the work, what came of an earlier try, whose job
  it's a part of, and the team it could share the work out among. `parts` is
  a job shared out: its parts (`partsOf`, the latest try at each), which are
  still to come in (`partsAwaited`), and whether it's to be left alone till
  they are (`waitsForParts`). `partsNews` tells a manager's agent how they
  came out, and `pickingUp` says which session a task carries on in. All are
  pure.
- `furniture/catalogue.ts` is the shop's catalogue (`furnitureSpecs`): each
  piece's name, the ground it covers, which sides critters walk round, what
  they do there (an agent's step or a need) and the seats they take, in the
  piece's own frame, shared so every player and runner reads a piece alike.
  `hooks` lists what a piece can show from outside the crib (`HookSpec`), and
  `furniture/hooks.ts` checks a value for a hook's kind
  (`hookValueProblem`). `furniture/hookTasks.ts` writes the tasks that ask an
  agent to wire a hook up or look it up again, and says which are due
  (`hooksDue`), so the web app and the terminal word them alike.
  `furniture/treasureSpecs.ts` lists the treasures in the catalogue, in its
  `treasures` aisle: ornaments with no uses, seats or hooks.
  `furniture/kitchenSpecs.ts` lists the kitchen aisle: the fridge, freezer and
  pantry hold groceries (`holds`: how they keep them and how many), and the
  rest are steps of making a meal (`{ kitchen: KitchenStep }` uses).
  `furniture/bathroomSpecs.ts` lists the bathroom aisle: the shower and the
  bath to wash in, the towel rail and the basin (`{ bathroom: BathroomStep }`
  uses). `furniture/playSpecs.ts` lists the play aisle: the toy chest,
  television, pool table and swimming pool, all for fun; the pool's seats sit
  below the lawn, since it's sunk into it. `furniture/tankSpecs.ts` lists the
  tanks aisle: three aquariums and three terrariums, each for fun and each
  keeping a `habitat` someone tends. `needs/bathing.ts` says which step of its wash a critter seeing to
  its hygiene is at (`bathStageOf`), worked out from its hygiene alone, so
  nothing is stored; whether it would rather a shower or a bath
  (`washOrder`, from its id); and what it's doing in words (`bathActivity`).
- `orders/order.ts` is what someone sends a critter to a piece to do: the
  buttons each piece offers (`errandsAt`), how long it keeps at it
  (`errandMinutes`, filling the need, `shortestErrand` at least), whether
  it's still waiting to set off (`isWaiting`), the piece it's at
  (`orderedPieceAt`) and, sent to wash, its wash's stage by the time left
  (`bathStageAt`).
- `tanks/upkeep.ts` is how well a fish tank or terrarium is kept: each care
  (feeding or misting, and cleaning) falls steadily from the minute it was
  last done (`tankLevelsAt`, by `tankCareLasts`), so nothing is written as it
  falls; its band (`tankBandOf`); whether it was just tended
  (`justTended`); and the HUD's words for each (`tankCareWords`).
- `food/groceries.ts` is the grocery shop's catalogue (`grocerySpecs`): each
  grocery's name, aisle, pack and whether it's kept chilled, frozen or dry.
  `food/larder.ts` reads the crib's larder: how much room its pieces have
  (`larderRoom`), what's kept each way (`larderKept`), what a basket costs and
  why it can't be delivered (`orderHitches`), and which piece each grocery
  sits in (`larderByPiece`). All are pure.
- `pets/petSupplies.ts` is the pet shop's catalogue (`petSupplySpecs`): each
  supply's name, aisle and pack, where in a tank each aquatic plant grows
  (`plantGrows`), and what a basket costs (`petBasketCost`).
  `pets/plantings.ts` reads what grows in an aquarium: how many it has room
  for (`plantRoomOf`), its plants back to front (`plantsIn`), the spot each
  takes (`placedPlants`, the same in the meadow and on the card) and the lines
  a count lists (`plantLines`). `pets/pets.ts` is the crib's cats and dogs
  (`StoredPet`): their coats' names, the name the shop suggests
  (`suggestedPetName`), and the food and toys each kind has in (`mealFor`
  picks the next meal by a hash, so every runner picks the same).
  `pets/petNeeds.ts` works out a pet's two needs, Fed and Play, from the
  clock (`petLevelsAt`), and `pets/petDay.ts` what it's doing
  (`petDoingAt`: eating, playing, napping, waiting by an empty bowl or
  pottering between haunts). Nothing is written as a pet goes about: only its
  meals are, by the first runner (`feedPet`), from the crib's supplies.
  `food/dishes.ts` is the cookbook (`dishSpecs`): what goes in each dish (a
  slot of groceries that will each do), how it's got ready (`chop`, `mix`)
  and what it cooks on. `food/meal.ts` is a meal as it goes: its stages
  (fetch, prep, cook, plate, eat, wash, skipping any the dish doesn't need),
  the stage at a minute (`mealStageAt`), the kitchen step each is done at
  (`stepOf`), and the dish a hungry critter makes (`chooseMeal`), chosen
  from what the larder and the kitchen allow by a hash of the critter and the
  minute, so every runner chooses alike. `food/mealWords.ts` says what a
  critter is doing at each stage (`mealActivity`), for the web app and the
  terminal alike.
- `views/` (imported as `@punktown/crib/views`) is how a piece of furniture
  shows a service's answer without an AI at each reading. A `ViewSpec` is a
  saved recipe: the tools to call (`sources`) and the components to draw
  (`blocks`), each with a JSONata expression over the answers. It is data and
  never code, since an agent writes it from what a stranger's service sent.
  `blockData.ts` is what each component is given, forgiving about how a
  service writes a date or a number; `readView` works a recipe out within
  limits and either reads every block or says why it's broken, so a renamed
  field is never drawn as an empty calendar (`lostNames.ts` tells that from a
  list with nothing in it). `takeReading` reads one end to end from a
  `ReadSources`, filling in its arguments' dates (`sourceArguments.ts`), and
  says whether trouble means it has `changed` or is only `unreachable`.
  `viewGuide` is what an agent reads to build one, its shapes written out from
  the checks themselves (`shapeOf`), and `viewTasks.ts` the tasks that ask it
  to. `storedText.ts` reads what's stored, which needs zod;
  `storedView.ts` doesn't, so the store and the web app's main bundle use only that.
  `@punktown/crib/testing/sampleViews` is seven made-up services with their
  recipes.
- `treasures/treasures.ts` says which treasures a crib has found from its
  tallies (`hasFound`, `foundTreasures`), how far it has got towards one
  (`treasureProgress`), and which just turned up (`newlyFound`).
- `ground/` (imported as `@punktown/crib/ground`) is the meadow as critters
  walk it: plane geometry (`geometry/`), the lot (`lot/`), walls and fittings
  (`plan/`, `openings/`), the ground each piece covers (`furniture/`), and a
  critter's journey along the way it finds (`navigation/`, `walking/`, with
  `walking/meadowGrounds.ts` saying what's in the way). It's here rather than
  in the web app so any runner can work out where a critter stands and how
  long a walk takes; the web app draws it. It never decides where a critter
  should go: `critterPlaces` in the web app does.
  - `town/` is what the household has built. `Town` is only what they asked for
    (land, paths, blocks by `plot:storey`), read off a stored plan by `townOf`,
    which leaves out anything it doesn't know. `grid/` is the uneven grid of
    plots, made from a fixed seed: plots are stored by number, so changing
    anything about how it's made would move everyone's houses. `areas.ts` groups
    blocks into houses, `doorways.ts` gives each its doors, `floorPlan.ts` its
    walls as a `BuildPlan`, and `standingPlan` joins those to any walls drawn by
    hand from before building was by the block (`drawn`).
  - `stairs/` puts a flight up to every floor over another (`stairsOf`). They're
    worked out from the town and the furniture, never stored: along a wall
    where they fit, clear of doors, of each other and of whatever's
    standing there. `reach` says whether there's a way up to somewhere, and
    `cribFloors` hands walks what's in the way on each floor along with the
    stairs between them. A place that may be upstairs is a `Spot`, whose
    `storey` is left out on the ground and is part of one on the stairs.
    `onTheirFloors` drops furniture whose floor has gone down to the ground.
  - `places/yard.ts` (`yardOf`) lays out the household's own things (desks, task
    board, out-tray, garden, stations, the place for each need, trees) one to a
    plot, on whatever land is free. It's worked out, never stored, so it must
    come out the same everywhere. Each thing has its own liking for each plot,
    so a new house moves what stood there and little else, and
    `elbowRoom.ts` turns down any plot that would shut something in.
  - Critters keep clear of walls by their own width: `critterReach` (as
    modelled, in `scale.ts`) past `wallHalf` (`town/walls.ts`). `furnishedHome`
    shuffles seats over by it, and `roomBlockers` keeps walks off walls and in
    the middle of doorways. Those lines are only a wish: `findPath` tries again
    without them (`compromises`) before it gives up on a way.
- `chats/chats.ts` is how critters' agents chat: whose turn it is
  (`whoseTurn`), whether a chat is still going (`chatIsLive`), who a critter
  could chat with (`chatPartners`), what its agent is asked for a line
  (`chatPrompt`), and how its answer is tidied into one (`chatLine`).
- `consults/consults.ts` is one critter asking another something
  (`StoredConsult`): whether it's still waited on (`isWaitedOn`), who has
  been asked (`askedOf`), what the asked critter's agent is told
  (`consultPrompt`: what it remembers and finished lately) and how its answer
  is tidied (`answerFrom`).
- `hires/` is who works for whom: where a job stands from what each side said
  (`hireStanding`), a critter's team, managers and everyone under it (`teamOf`,
  `managersOf`, `everyoneUnder`), why one can't be taken on (`whyNotHire`: work
  only goes down the web, never round), and how an agent is asked and its
  answer read (`hirePrompt`, `hireAnswerFrom`). `agents/hiring.ts`
  (`startHiring`) has the critter's own agent decide on each offer.
- `memories/memories.ts` is what a critter remembers between tasks
  (`StoredMemory`): what its agent goes by (`ownMemory`: only what its own
  person wrote or had it write), what the household reads (`memoryOf`) and why
  one can't be kept (`memoryProblem`). `filedMemoryId` is the note one was kept
  in before critters had their own, which `startCrewmate` moves out.
- `keepsakes/keepsakes.ts` says where a keepsake is kept (`keepsakePlace`:
  a web address or a file's full path) and why one can't be left
  (`keepsakeProblem`).
- `briefs/briefs.ts` is who a critter is (`StoredBrief`) and the system
  prompt it makes for its agent (`roleOf`). `briefs/mayDirect.ts` says who may
  write that, or when it works, as the rules have it. One is never deleted, only blanked (`asItComes`), since a
  critter with none has its checkout's files.
- `freeWill/` is what a critter with an agent does with its own time.
  `freeWill.ts` says how many calls a day it may make and has made
  (`freeWillOf`: only its own person's say, `callsLeft`), and is every change
  to that as a pure reducer (`changeFreeWill`). `freeChoices.ts` lists what it
  could do, none of it work. `whimPrompt.ts` asks its agent to pick one, and
  makes nothing of a reply that isn't one of them (`whimFrom`).
  `runner/leisure.ts` says when it has nothing to do (`isAtLeisure`).
- `schedules/` is when a critter works. `schedules.ts` says which schedule it
  goes by (`scheduleOf`: only its own person's) and which shifts to start
  (`shiftsDue`: the latest start gone by that nothing has seen to, so a week
  missed comes to one). `shiftTimes.ts` finds a shift's last and next start
  over `wallClock.ts`, which reads and sets the clock in any time zone, across
  the clocks changing. `changeSchedule.ts` is every change to one as a pure
  reducer, `null` when there's nothing left to change. `schedulePrompt.ts`
  asks an agent for the whole schedule as JSON and keeps none of a reply that
  doesn't hold together (`workedOutFrom`). `shiftWords.ts` says a shift, and
  when it's next, as people would.
- `checkouts/checkoutCritter.ts` works out the critter that lives in a
  checkout on one computer: its home, a hash of the computer's id and the
  checkout's top folder, and the name and species that follow from them. The
  terminal and the desktop app both use it, so a checkout has one critter.
  `crew.ts` adds crewmates to it (`crewOf`), under the same home and a
  number, for a terminal running several tasks at once in one checkout.
- `ground/scale.ts` holds `householdScale`, the one scale critters, furniture,
  desks and pets stand at beside the buildings. `furnitureSpecs` and the
  layouts in `ground/places` are written as modelled; whatever gives out a
  place or a size in the world (`groundSize`, `furnishedHome`, `yardOf`) has
  put it to scale with `toScale`, so never scale what comes from those again.
- `ground/` (imported as `@punktown/crib/ground`) also says where a tool is
  used: `toolPlaceAt` picks the nearest piece or the yard's fitting for a
  `Destination`, `arrivingIn` paces a walk to end on time, and `stations`,
  `poseAtPiece` and `poseInYard` say where a critter stands there and what
  it does. `furniture/pluginPieces.ts` guesses which piece a plugin's tools
  belong at (`likelyPieceFor`), from its name and address.
- `spending/` (imported as `@punktown/crib/spending`) is what a computer's
  agents have cost. `startCrewmate` runs each kind of call through `metered`,
  **so a new kind of call must go through it too** (`runAgentFor`), and each
  is a line in a `SpendLedger`, which `ledgerIn` keeps in files the terminal
  and the desktop app both append to, a file to a month. `spendBook` adds a
  month up and says what the total leaves out. It's the person's own bill, so
  it stays on their computer and never goes to the crib.
- `keys/` (imported as `@punktown/crib/keys`) is the API keys a person added
  on their computer, each with a quota for the month. `keyRing` chooses an
  agent's next key by what the ledger says each was used for, and **fails
  closed**: with keys added but none left, or none readable, the agent doesn't
  start, since its own sign-in would spend what the quota saves. `keepReady`
  has a task wait in its queue for one, and `keyed` gives small calls theirs.
  `KnownAgent.takesKey` says how an agent is given a key, and `null` keeps
  keys from one that can't be told to use it or doesn't say what it spends.
  An agent that would keep the key somewhere of its own is set not to, in the
  folder it gets (`takesKey.home`).
  **The key itself never enters this package**: an `AgentKey` goes without
  it, and whatever starts the agent looks it up by `KeyUse`.
- `agents/` (imported as `@punktown/crib/agents`) is how a runner with a
  checkout works through its critter's tasks with an AI agent, as a client of
  the Agent Client Protocol (`@agentclientprotocol/sdk`), never a vendor SDK.
  `knownAgents` lists the agents PunkTown starts with `npx`, and `agentFor`
  picks the one a task asks for by name over its checkout's; a task that only
  looks (`scout`) has its agent kept from changing anything (`onlyLooking`);
  an agent that would decide for itself is kept in the mode it asks in
  (`askingFirst`, by `KnownAgent.asksIn`) and **isn't given the task if it
  can't be**, so look at what mode a new version of an agent starts in before
  taking it;
  another try at some work picks up the earlier try's session where the same
  agent can (`pickUp`, `openSession`); finished work that asks for a pull
  request is handed to its place's `deliver` (`workIn`), and the pull
  request left as the task's keepsake (`pullRequestKeepsake`); an ask to
  take finished work back is answered once the critter has no work in hand,
  by the runner's `undo` (`createUndoing`), and an ask to merge accepted
  work's pull request as it comes, by its `merge` (`createMerging`);
  `runAcpTask` runs
  one task over any ACP `Stream`, turning permission requests into
  `PermissionQuestion`s and handing an agent each message from its
  `Inbox` as the next prompt of the same session; `createTaskRunner` takes
  up the critter's tasks one at a time (**an agent never waits for its
  critter's team**: a turn that ends with parts still out puts its job back in
  the queue with its session, and `nextTask` takes it up once they're in;
  `createJobs` keeps what a job needs from one go to the next, and stops its
  parts with it), each in a `Workplace` of its own
  when given one (a crewmate's git worktree), moving each task and the critter's
  status along together, asking in the crib as well as wherever it runs,
  and following what people ask of the task in hand (`steering`: a message
  goes to its agent once, by id, and a stop aborts it) and the crib's
  `taskLimitMinutes` (`timeLimit`, which counts the agent's working time,
  leaving out waits on someone's answer), watching for an agent gone quiet
  (`quietWatch`, which hears every update the agent sends through the
  task's `heard`), and waiting for this computer's turn to run an agent
  first when given `turns` (`agentTurns`: `keepTurns` holds one turn at a
  time for the next task, which stays queued meanwhile), with `paced` keeping its
  `activity` writes to every `activityEverySeconds`, `asking.ts` putting its
  agent's questions to the household, and each task's end
  keeping what its work cost (`spent`: its time, and the tokens and cost
  `runAcpTask` heard of through `keepSpending`, worded by `runner/spend`); `pluginServers` turns the
  crib's plugins into servers to connect to. **A critter's body is the only
  way its agent can act on the crib or a plugin**: `errands.ts`
  (`createErrands`) puts every such tool in one queue, and `goTo` walks the
  critter to where it's used before the tool does anything, by the same
  path-finding the meadow draws, writing the critter's `errand` for every
  player to follow. A tool that must happen somewhere awaits `goTo` before
  its work, never after. `goTo` also takes a neighbour, whose desk it walks to
  (`visitorPlace`). `callers.ts` (`createCallers`) has a critter's visitors and
  its tools take turns, and lets one that's out asking itself answer from where
  it stands, so two asking each other never wait for good. `answering.ts`
  (`startAnswering`) has the critter's own agent answer a visitor, with no
  tools or files, so an answer holds nothing the crib couldn't read already.
  It never waits for one of `turns`: whoever asked is holding it.
  `scheduling.ts` (`startScheduling`) keeps a critter to its schedule: its
  agent turns what someone asked for into shifts, with no tools or files, and
  each shift's task is queued as its time comes.
  Starting the agent is the
  runner's own (`runAgent`), since a terminal spawns it and the desktop app
  asks its Rust side to. `startOwnTime` is what every crewmate does beyond
  its tasks: `startDeciding` has its agent choose what to do when it has
  nothing to, and `startChatter` chat with a neighbour's, on its social breaks
  (`chatPartners`) or when it chose to, a line on its turn from `chatPrompt`.
  Each is a call counted in the crib before it's made (`followOwnCalls`), and
  goes through `onlyTalk`, as answering and scheduling do: an empty folder, no
  tools and every permission refused. A task with `thinksLittle` has its
  session set to the agent's low thought level (`littleThought`), where it has
  one. `createHookAsker` queues its agent a
  task to look up a hook, or copy a board or note, again when it's due
  (`hooksDue`, `boardsDue`, `sheetsDue`), asking only while this runner
  holds the critter. `startCrewmate` puts one of a checkout's crew to work,
  hosting the crib's tools for its agent and running its task runner, in
  the checkout for its own critter (`ownPlace`) and apart for the rest; the
  terminal and the desktop app both run their crews with it.
  `post.ts` seats a critter for each task by its brief (`postFor`): at a
  computer in its checkout, or at a writing desk in an empty folder with the
  village's tools alone (`villageToolsOnly`). It follows only a brief its own
  person wrote, and keeps a critter described by anyone else to a writing
  desk. `acpRole.ts` turns that into what a session opens with
  (`sessionRole`): ACP's `systemPrompt` where the agent advertises it.
  `worktrees/` keeps a task's git worktree, on a branch
  of its own (`branchOf`), and opens its pull request, and merges it once
  its work is accepted (`worktreesOf`, `leftBehind`, `worktreeSetup`,
  `openPullRequest`, `mergeIn`), reaching the computer only through a
  `Machine` (git, `gh`, files and setup commands), which the terminal
  fills with Node and the desktop app with its Rust side.
  `checkpoints.ts` keeps a checkpoint of the checkout itself around each
  task there (`checkpointsIn`, for `checkoutPlaceOf`) and takes a task back
  from them (`undoIn`), through the same `Machine`: the scratch index sits
  beside the checkout's own in its git folder, so no temporary folder is
  needed.
- `tools/` (imported as `@punktown/crib/tools`) is the crib's own tools for
  an agent, as an MCP server (`@modelcontextprotocol/server`):
  `createCribTools` lists the furniture and its hooks and shows a value on
  one (`set_hook`, checked by `hookFrom` so a wrong value goes back to the
  agent with a reason), keeps boards, notes and whiteboards, keeps what
  the critter remembers (`memoryTools`: `read_memory` and `write_memory`,
  which every task's prompt asks its agent to use, and which never writes over
  what this agent hasn't read), leaves
  keepsakes, and shares work out (`taskTools`: `list_critters` reads the
  household through `householdStore`, and `queue_task` queues a task for
  another critter, marked `queuedBy`, within `sharingLimits`, perhaps
  waiting for other tasks it names in `after`), and asks another critter
  something (`askTools`: `ask_critter`, only for an agent with a critter to
  walk over), and takes on a team (`teamTools`: `offer_job` and `end_job`) and
  runs it (`delegateTools` and `partTools`: `delegate`, `send_back`,
  `tell_part` and `stop_part`, each only for the critter's own job in hand,
  within `delegationSettings`). `cribToolsOn` makes them afresh for each agent, on a Firestore
  connection, as whoever runs the critter, and `withErrands` wraps every tool so it takes its turn as one of the
  critter's errands: a tool that works at a piece awaits `goTo` first, then
  reads afresh what it's about to change, since the walk took a while. An
  answer marked as an error is what the critter says over its head
  (`problemIn`). The runner hosts them itself:
  the terminal and the desktop app each listen on `127.0.0.1` and hand the
  agent `toolsBridge`, a few lines of Node it starts over stdio (which every
  ACP agent can) that says a one-off token and then pipes MCP to the runner
  and back. `lineTransport` is the tools' end of that pipe, one message a
  line, whichever runner reads the lines off it. Test the tools over a real
  MCP exchange with the server SDK's `InMemoryTransport`.
- `plugins/sourceReader.ts` reads a view's sources from the crib's plugins
  (`createSourceReader`), signed in as this computer is, and only ever with
  tools that read (`readingTools.ts`: what the plugin says of a tool, or else
  its name). `agents/viewKeeping.ts` keeps a critter's views current with it
  (`startViewKeeping`, from `startCrewmate`), answers what people ask of them,
  and queues a task to mend one whose service has changed.
  `firestore/viewStore.ts` writes a recipe, its readings and those asks.
- `plugins/pluginRelay.ts` passes the crib's plugins on to an agent through
  its critter (`createPluginRelay`): it connects to each server, and hosts
  one of its own offering the same tools, each used once the critter is at
  the plugin's piece. The agent never sees a sign-in's token.
- `firestore/` (imported as `@punktown/crib/firestore`) reads and writes it.
  `watchRunningCrib` listens to the crib (its meals, furniture and larder too,
  which cooking needs), and `runCrib` makes a Node runner
  (the terminal, the server) do its duties on every change and on a steady
  tick, until stopped; a browser tab does the same through React.
  `createRunnerWrites` is the table
  of writes behind each duty, checking the lease in the same transaction
  whenever it acts for a critter (as `setStatus` and `setActivity` do too).
  Its `cook` writes the meal, takes a grocery of each kind it names from the
  larder and checkpoints the critter's needs in one transaction, and gives up
  with `LarderShort` if another critter took one first. Its `setOff` and
  `dropOrder` set a critter's order going (or drop it, with no minutes) only if
  it's unchanged, giving up with `OrderChanged` otherwise; `sendCritter` is
  the write any member makes to give the order. `createTaskWrites`
  queues tasks and moves them along, which any member may do; only its `end`
  finishes one, writing its agent's report and, when done, earning the crib its
  acorns in the same transaction. `review` looks finished work over once, and
  queues the follow-up of work sent back in the same transaction. Each update
  fills in what a task stored before reviews lacks (`lackedByOlderTask`), since
  the rules' shape check wants every field. `purse.ts` reads a crib's acorns (`purseOf`, the starting
  acorns while it has no purse yet) and makes the write that moves them
  (`purseChange`), which goes beside whatever earned or spent them.
  `tallies.ts` does the same for the tallies (`talliesOf`, `tallyChange`):
  `TaskWrites.end`, `TaskWrites.review` and `answerQuestion` each count in
  the same transaction as what they count. A treasure is put away without a
  refund, since it has no price.
  `createFurnishingsStore` reads or follows the furniture and what its hooks
  show, writes a hook, and takes a piece away with its hooks, refunding its
  price, for the web app and the terminal's MCP server alike. `createKeepsakeStore` reads, follows and
  leaves keepsakes, and finds the task a critter's agent has in hand.
  `createBriefStore` reads, follows and writes who each critter is.
  `createScheduleStore` follows when each critter works, makes a change to one
  (`changeSchedule`, in a transaction, started afresh over somebody else's),
  and queues a shift's task as it marks that start seen to.
  `createChatStore` follows chats, starts one and adds each line.
  `createFreeWillStore` follows what critters do with their own time and makes
  a change to one in a transaction, saying whether there was a call to take.
  `createMemoryStore` reads, follows and writes what each critter remembers,
  and moves one out of a filing cabinet (`unfile`).
  `createConsultStore` follows what critters ask each other, asks, answers and
  gives up, each only while the question is still the one open.
  `createLarderStore` follows the larder and delivers an order, a grocery at
  a time, each paid for in the write that delivers it. `createTankStore`
  follows every tank's upkeep and writes the minute of a care, as whoever did
  it; `freshTank` is a tank's upkeep as it's bought, and putting a piece away
  clears its tank's. `createPetStore` follows every aquarium's plants,
  brings a basket home paid for in the same write, moves a plant between home
  and a tank, the supplies and the planting in one batch so the rules can
  check every plant is accounted for, and adopts a pet (paid for in the same
  write) or renames one. A plant or a meal writes only the counts it moves,
  so the rules check only those. Putting an aquarium away gives its plants
  back. `watchRunningCrib` follows the pets and the supplies with the rest,
  since the first runner feeds hungry pets from them.
  `moveIn` writes a checkout's critter the first time it's run.
  `answerQuestion` answers what a critter's agent asks, earning for a sample
  critter's task. `readCrib.ts` turns stored documents into the crib's shapes
  and imports nothing from Firebase, so it is also exported alone as
  `@punktown/crib/firestore/read`, for the extension's background, which reads
  with Firestore's lite build.

Every interval and limit is in `runnerSettings` from `@punktown/models`; read
it rather than writing a number.

## Testing

`@punktown/crib/testing/fakeFirestore` is just enough of Firestore, in memory,
to run the store against. Mock `firebase/firestore` with its `module` and the
code under test, here or in an app, runs on it unchanged.
`@punktown/crib/testing/seedCrib` stores a sample crib to watch, and
`@punktown/crib/testing/sampleCrib` is the same crib as a runner sees it.

Test the ACP client against an in-process agent made with the SDK's `agent()`
builder, so it speaks the real protocol without starting a model; tests never
run a real agent or spend an API key.
