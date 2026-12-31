# Models

`@punktown/models` is the shape of everything PunkTown stores in Firestore. It has
no dependencies, so the web app, the rules, the CLI and any future server code
can all import it.

Firestore has no schema of its own: these types are the schema. Each document
type comes with a `DocumentSchema` describing it field for field. The schema is
type-checked against the type (every key present, each spec's kind matching the
field's type, `nullable` exactly when the field can be `null`), and
`@punktown/firestore-rules` generates its shape checks from it. A field added to
a type will not compile until its schema describes it, and once it does, the
rules accept it.

## Layout

```
users/{uid}                          UserDocument
invites/{code}                       InviteDocument
servers/{serverId}                   ServerDocument (one of PunkTown's servers, while it runs)
cribs/{cribId}                       CribDocument (name, owner, hosting, shared clock)
cribs/{cribId}/members/{uid}         MemberDocument (id is the member's uid)
cribs/{cribId}/plans/main            PlanDocument (the land, paths and blocks the household asked for)
cribs/{cribId}/critters/{critterId}  CritterDocument
cribs/{cribId}/tasks/{taskId}        TaskDocument (the crib's work queue, reports and reviews)
cribs/{cribId}/furniture/{itemId}    FurnitureDocument (priced by furniturePrices)
cribs/{cribId}/purses/main           PurseDocument (the crib's acorns and what last changed them)
cribs/{cribId}/tallies/main          TalliesDocument (tasks done and work looked over, for treasures)
cribs/{cribId}/larder/{grocery}      LarderDocument (how much of one grocery, priced by groceryPrices)
cribs/{cribId}/meals/{critterId}     MealDocument (the meal a critter last made, and what went in it)
cribs/{cribId}/hooks/{hookId}        HookDocument (what a piece shows from outside the crib)
cribs/{cribId}/keepsakes/{id}        KeepsakeDocument (what finished work left in the world)
cribs/{cribId}/boards/{furnitureId}  BoardDocument (a kanban board's columns and lanes)
cribs/{cribId}/cards/{cardId}        CardDocument (one card on a kanban board)
cribs/{cribId}/sheets/{sheetId}      SheetDocument (a filing cabinet's note or a whiteboard's diagram)
cribs/{cribId}/plugins/{pluginId}    PluginDocument (a remote MCP server critters use, by address and piece only)
cribs/{cribId}/views/{furnitureId}   ViewDocument (what a piece shows from a plugin, as a recipe)
cribs/{cribId}/viewReadings/{id}     ViewReadingDocument (what a view last read, by its piece's id)
cribs/{cribId}/viewAsks/{askId}      ViewAskDocument (someone asking for a view to be read again)
cribs/{cribId}/chats/{chatId}        ChatDocument (two critters' agents chatting on the bench)
cribs/{cribId}/schedules/{critterId} ScheduleDocument (when a critter works and what at)
cribs/{cribId}/freeWills/{critterId} FreeWillDocument (what a critter does with its own time, and its limit)
cribs/{cribId}/memories/{critterId}  MemoryDocument (what a critter remembers between tasks)
cribs/{cribId}/consults/{critterId}  ConsultDocument (what a critter last asked another, and the answer)
cribs/{cribId}/hires/{hireId}        HireDocument (one critter working for another, or the offer of it)
cribs/{cribId}/runners/{runnerId}    RunnerDocument (a computer running the crib)
cribs/{cribId}/leases/{critterId}    LeaseDocument (which runner runs a critter)
```

What goes in one document and what gets a document of its own follows from who
writes it and what must stay consistent:

- The build plan is one document because what a block looks like, and whether it
  fits, depends on those round it, so a stroke runs as a transaction over the
  whole plan. It holds only what people asked for; never store what can be
  worked out from it, such as a wall or a roof.
- Critters, tasks, furniture, hooks, keepsakes, cards, sheets, plugins and members each get a
  document per item. So does each grocery in the larder, so an order pays for one grocery
  at a time and the rules can price each payment without adding up a whole basket. They stand alone and are written by different people, often at the same time.
- A critter's meal is a document of its own beside the critter, under the
  critter's id, rather than a field of it: the critter's shape check needs
  every field, so a new one would turn away critters stored before it. Its
  runner writes it with the groceries it takes and the critter's needs, in one
  transaction.
- Values that change every tick are stored as a snapshot plus the time it was
  taken, and every client steps them on from there: the clock (`minute` at
  `setAt`) and a critter's needs (levels at a meadow `minute`). Only changes the
  simulation cannot predict write anything.
- Liveness is a heartbeat, never a flag someone has to clear: a runner is alive
  while its `heartbeatAt` is within `runnerSettings.staleAfterSeconds`, a lease is
  good while its runner is alive, and the clock runs until
  `clockLapseSeconds` after its `keptAt`. A computer that vanishes stops
  counting without anyone writing anything.

## Changing a stored model

Storing something new about a person, or showing it to someone new, changes what
the privacy page promises. Update `packages/apps/web/privacy.html` and its date in
the same change.

Documents keep whatever was last written to them, so editing a type changes no
data. Prefer adding a nullable field to renaming or retyping one, and decide
how existing documents get the new shape before shipping the change.

Cribs founded before `hosting` and `clock.keptAt` existed lack both. Readers
treat them as local with a clock kept when it was set, and the owner's runner
adds them the first time it keeps the clock. Remove that once no such crib is
left.

Critters and runners stored before `home` existed lack it. Readers treat it as
`null` (a critter or runner with no home), the rules read it with
`get('home', null)`, and a critter's runner adds it the first time it records
the critter's needs. A runner from before `home` only ever beats, which the
rules allow, and is forgotten once it stops. Remove that once no such critter
is left.

Critters stored before `activity` or `errand` existed lack them too. Readers
treat each as `null`, and a critter's runner adds it with any change it writes
to the critter. Remove that once no such critter is left. A plugin stored
before `piece` existed is read with the piece its name suggests
(`likelyPieceFor`), since a plugin is never changed, only added and removed.

A piece of furniture's `kind` is one of `furnitureKinds`, so the rules refuse
anything the shop doesn't sell. Readers leave out a kind they don't know, so a
piece placed from a newer build is skipped rather than drawn wrong by an older
one.

A hook's value lives in a document of its own beside its piece, one per hook
(`hookDocumentId`), so an agent writing what a calendar shows never touches
where the calendar stands, and pieces placed before hooks existed need no
change.

A pair of critters keeps one chat document (`chatDocumentId`), started over
for each chat, so chats never pile up. A schema can only count a list's
items, so the rules hold each line to `chatSettings.lineLength` themselves.

A critter keeps one consult document, under its own id, which its next
question to another critter writes over. `askId` tells the two apart, so an
answer never lands on a question it wasn't given to.

A part of a manager's job is a task document like any other, which names the
job in `partOf` and never the other way round, so giving parts out never
touches the job. How a job stands follows from its parts, and is never stored.

A pair of critters keeps one hire document (`hireDocumentId`), named for the
manager first. It holds each side's answer and never says outright that a
critter is hired, since that follows from the two of them.

A critter keeps one schedule document, under its own id. Its shifts are a map
in it, since an agent works them all out at once and a start is marked seen to
on the shift itself. The rules can't look inside a map, so `workedOutFrom` in
`@punktown/crib` holds each shift to `scheduleSettings` before it's written.

A critter's free will is one document too, under its own id: its person's
daily limit, the calls it has made since midnight (`callsUntilMs` is the next
one, so nothing has to reset the count) and its last few choices, newest
first. `freeWillSettings` holds how often it decides and what it's allowed.

What a critter remembers is one document under its own id (`memories`), all of
it in one text, since its agent reads it whole and writes it whole. A blank
one is a critter that has been made to forget; nothing deletes one.

A keepsake is written once and never changed, so it lives in a collection of
its own rather than on its task, which runners and players keep moving along.
One on the web (`place: "web"`) is a link players open, so its `where` is
always `http` or `https`.

Timestamps are typed by shape (`Timestamp`), so either Firebase SDK's class
satisfies them. Write them with `serverTimestamp()`: the rules only accept the
server's clock.
