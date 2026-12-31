# Firestore rules

`firestore.rules` is generated: edit the TypeScript in `src/rules` and build.

The rules are written with the `@firestore-rules` generator, as Blotch's are: a
root `FirestoreRulesModel` in `src/rules/index.ts` declares the shared
functions, and each collection lives in its own module. `npm run build` renders
them into `dist/firestore.rules` (ignored, never committed) with `tsx`, which
replaces the generator's CommonJS-only CLI. The deploy workflow builds them and
deploys rules, indexes and site together.

`firestore.indexes.json` holds the indexes that queries the rules allow need in
production. The emulator never asks for an index, so a query that passes its
tests here can still fail live: add its index in the same change. Today that is
the collection-group index on `members.uid`, which finds the cribs someone
belongs to.

Rules also have to stay small. Firebase refuses any that compile to over 250 KB,
and only as a deploy makes them live, with an error about something else ("409,
Release already exists"), so the site and its rules both stay as they were. The
build fails well before that (`largest` in `src/build.ts`). Compiled rules hold
every name and path in full wherever it's written, so put a list or a long check
that's needed twice in a rules function: `prices.ts` holds every price once.

## Typed against `@punktown/models`

- Every document's shape check (`isCritter`, `isPlan` and the rest) is generated
  from its schema in `@punktown/models` by `schemaRules.ts`, so the rules always
  demand exactly the fields the types declare.
- Field names in hand-written conditions go through `field<Document>()`,
  `unchanged<Document>()` and `stampedNow<Document>()`, so a renamed field fails
  the build here.
- Collection names come from `collections`.

Things the generator does that are easy to trip on:

- Functions are collected from the rendered class's own prototype, and named
  from the call stack. Declare every rules `function` as a getter directly on
  `RootRules`; one inherited or mixed in is dropped without a warning.
- There is no `read` or `write`: say `get`, `list`, `create`, `update` and
  `delete` separately.
- Comments never reach the output. Put rationale in the TypeScript.

## Access, in short

Signed-in people own their `users` document. A crib is visible only to its
members, with membership checked by one `exists` on `members/{uid}`. Members
write everything inside a crib, held to its schema, and server timestamps are
required wherever a document records when. Those writes check membership with
`existsAfter`, so the batch that founds a crib can fill it too; nobody gains a
membership that way that joining would not have given them. Founding a crib
again over one that stands is refused, because its `createdAt` cannot change. Only the owner renames or deletes a
crib, chooses whether it is hosted (and only with the `hosted` claim billing
sets), opens, lists or withdraws invites, or removes players. Every clock write stamps `keptAt` with
the server's time; keeping the clock moves only that stamp.

Running a crib is guarded by liveness, judged by the server's clock against
`runnerSettings` in `@punktown/models`: each member writes and beats only their
own runner, and anyone may clear one that stopped beating. A lease can only
name the claimant's own live runner, for a critter that exists, and cannot be
taken from a runner still beating. While a live runner holds a critter's lease,
only its owner changes the critter's status, activity, needs or position. A crib's acorns (`purses/main`) move only by
what the same write does elsewhere: a task moving to done earns
`acornSettings.perTask`, a piece appearing costs its price, and one
disappearing gives its price back. The count never goes below nothing, and
nobody deletes the purse. A new piece must be paid for by the write that
places it, and a task done stays done, so it earns once. The tallies
(`tallies/main`) move the same way: one `done` as a task moves to done, and one
`lookedOver` as a review appears on a task, each by its own write and never
deleted. A treasure goes down free, under its own kind as its id, only once
its tally has reached its milestone (`found`), and has no price for the purse
to charge or refund. A grocery (`larder/{grocery}`, only one there is to
order) arrives only as the same write pays for it: the purse names the
grocery, and moves by its price for each one more there is. Nobody takes a
delivery back or deletes the larder. A grocery is taken (`taken`) one at a
time, only by the write that starts a meal (`meals/{critterId}`, stamped
with the server's time) naming it, and a meal is started only by the
runner holding its critter's lease, as itself. A piece never changes its kind. A task's report is
written only by the write that ends it, and never changed. Finished work with a
report is reviewed once, by anyone in the crib, as themselves with the server's
time, and nothing else changes in that write. A follow-up names a task that
exists, and never changes which. A part of a job (`partOf`) is queued only by the runner holding the manager, under
an open job of that manager's, for a critter it has hired (`sharedOut`), or as
work that part sent back (`sentBack`). A task somebody has started and put back
in the queue (`isStarted`: `queued` with a `session`) can be told something or
stopped, and never deleted. A task stored before reviews moves only when
its write fills in the fields it lacks (`fieldOr` reads them meanwhile). A hook is written as the person writing it,
stamped with the server's time, under the id its piece and hook make, so two
documents never claim one hook. A keepsake is written once, as the person
writing it with the server's time, and never changed; one on the web must be
an `http` or `https` address, so it can never be a script. A chat lives
under the id its two critters make, each line held to its length, and only
whoever started it is named as having done so. A consult lives under the
critter asking, and only whoever holds that critter's lease (`runsCritter`)
asks as it or gives up. Only whoever holds the asked critter's lease answers,
once, changing nothing else, so nobody puts words in another person's
critter's mouth. A hire lives under its manager and the critter hired
(`hires.ts`): any member offers or ends one, but an answer to it is only ever
written, once, by whoever runs the critter giving it. Who a critter is (`briefs`), when it works (`schedules`),
what it does with its own time (`freeWills`) and what it remembers
(`memories`) direct an agent on somebody's computer, so all four go through
`createDirectingRules`: only whoever runs the critter writes one, or whoever
wrote it last while nothing does, and nobody deletes one. People join only by writing their own
membership, either in the batch that founds the crib or with an open invite to
that crib. Anything not matched is denied.

PunkTown's server signs in with the `server` claim (`isServer`), which only a
token minted with the project's credentials carries. It is no member: in a
crib marked hosted (`isHostingServer`) it lists and reads the crib, keeps
the clock without setting it, writes only `server` runners (which members
may not), takes leases, reads critters and tasks, and changes only what a
critter it holds is doing. It reads the furniture and the larder, and cooks
for a critter it holds as a member's runner would. `isCribRunner` (a member, or the server in a
hosted crib) guards what both may do. It may always delete its own runner,
so it can leave a crib that has just stopped being hosted.

## Tests run against the emulator

`npm test` builds the rules, then runs Vitest inside
`firebase emulators:exec`, so it needs Java 25. These tests are excluded from
the root Vitest config. The first run downloads the emulator; if that download
fails, no rule was evaluated, so retry rather than changing a test.
