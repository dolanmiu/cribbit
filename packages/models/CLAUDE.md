# Models

`@cribbit/models` is the shape of everything Cribbit stores in Firestore. It has
no dependencies, so the web app, the rules, the CLI and any future server code
can all import it.

Firestore has no schema of its own: these types are the schema. Each document
type comes with a `DocumentSchema` describing it field for field. The schema is
type-checked against the type (every key present, each spec's kind matching the
field's type, `nullable` exactly when the field can be `null`), and
`@cribbit/firestore-rules` generates its shape checks from it. A field added to
a type will not compile until its schema describes it, and once it does, the
rules accept it.

## Layout

```
users/{uid}                          UserDocument
invites/{code}                       InviteDocument
cribs/{cribId}                       CribDocument (name, owner, shared clock)
cribs/{cribId}/members/{uid}         MemberDocument (id is the member's uid)
cribs/{cribId}/plans/main            PlanDocument (every wall and fitting)
cribs/{cribId}/critters/{critterId}  CritterDocument
cribs/{cribId}/tasks/{taskId}        TaskDocument (the crib's work queue)
cribs/{cribId}/furniture/{itemId}    FurnitureDocument
```

What goes in one document and what gets a document of its own follows from who
writes it and what must stay consistent:

- The build plan is one document because walls form a graph. A gesture rewrites
  several walls at once, so it runs as a transaction over the whole plan.
- Critters, tasks, furniture and members each get a document per item. They
  stand alone and are written by different people, often at the same time.
- Values that change every tick are stored as a snapshot plus the time it was
  taken, and every client steps them on from there: the clock (`minute` at
  `setAt`) and a critter's needs (levels at a meadow `minute`). Only changes the
  simulation cannot predict write anything.

## Changing a stored model

Documents keep whatever was last written to them, so editing a type changes no
data. Prefer adding a nullable field to renaming or retyping one, and decide
how existing documents get the new shape before shipping the change.

Timestamps are typed by shape (`Timestamp`), so either Firebase SDK's class
satisfies them. Write them with `serverTimestamp()`: the rules only accept the
server's clock.
