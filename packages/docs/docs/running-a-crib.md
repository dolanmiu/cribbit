---
sidebar_position: 5
title: Running a crib
---

# Running a crib

A crib is shared: everyone invited into it sees the same critters, the same clock and the same
walls. Something has to run those critters, which today means living through their needs, and soon
means running the agents behind them. Cribbit gives each crib one of two homes for that work.

| Crib       | Where the critters run                               | When time passes            |
| ---------- | ---------------------------------------------------- | --------------------------- |
| **Local**  | On the computers of everyone in the crib, shared out | Only while someone is there |
| **Hosted** | On Cribbit's servers                                 | Always, even with nobody in |

Every crib starts local. Hosting costs money to run, so it will need a subscription; until billing
exists, the Options dialog's Crib page shows it as not ready, and the database rules only let a
crib's owner choose it while their account carries the `hosted` claim that billing will set.

## Runners

Every copy of Cribbit open on a local crib is a **runner**: a browser tab today, and later the
desktop app, the terminal app or one of Cribbit's servers. A runner writes itself into the crib
(`cribs/{cribId}/runners/{runnerId}`) and beats every 20 seconds. It counts as alive for 90
seconds after its last beat. Nobody has to announce that a runner has gone: when a laptop sleeps,
a tab crashes or the network drops, the beats stop and the runner stops counting.

## Sharing out the critters

Each critter is run by exactly one runner, recorded as a **lease** at
`cribs/{cribId}/leases/{critterId}`. A lease is good for as long as its runner is alive, so there
is nothing to renew, and a runner that goes quiet loses all its leases at once.

Who runs which critter is a pure function of the crib, `assignCritters`:

1. Share the critters out between the live runners in proportion to the capacity each offered,
   the earliest arrival taking any odd one.
2. Leave every critter with the runner already running it, while that runner is within its share.
3. Give the rest to whichever runner has the most room left.

Every runner works this out from the same crib and acts only on its own part: it claims critters
the sharing-out gives it and hands back the ones it gives to someone else. Nobody coordinates, and
a runner joining or leaving moves as few critters as it must. When a second player opens a crib of
three critters, the first keeps two and hands one over; when they close their laptop, their critter
comes back within about a minute and a half.

The database rules are what make this safe. A claim must name one of the claimant's own live
runners, and nobody can take a lease from a runner that is still beating. Two runners that briefly
see the crib differently can leave a critter waiting a moment, but never run it twice. Only a
critter's runner may change what it is doing (its status, needs and position), and its writes
check the lease in the same transaction, so a tab that lost its critters while asleep cannot wake
up and write stale state over the runner that took them on.

## The clock stops when everyone leaves

Needs count meadow minutes, not real time, so the clock is the only thing that decides whether
life goes on. The first runner to arrive stamps the clock's `keptAt` every 30 seconds, and the
clock stops two minutes after the last stamp. Nobody has to be there to stop it: when the last
player leaves, the stamps simply end. Every player works the time out the same way, capped at that
moment, so the meadow waits where it was left.

The next runner to arrive finds the clock stopped and starts it again from the minute it stopped
at. Coming back after a week replays only the minutes that were lived, never the week. A hosted
crib uses the same clock, kept by Cribbit's servers, so its time never stops.

## What each runner does

`runnerDuties` turns the crib into a list of duties for one runner, and the app carries them out:

| Duty         | When                                                                       |
| ------------ | -------------------------------------------------------------------------- |
| `join`       | The runner is not in the crib yet, or was cleared out of it.               |
| `heartbeat`  | Its last beat is 20 seconds old.                                           |
| `keepClock`  | It arrived first and the clock's stamp is 30 seconds old, or anyone if 60. |
| `claim`      | The sharing-out gives it a critter that is free or whose runner is gone.   |
| `release`    | The sharing-out gives one of its critters to someone else.                 |
| `checkpoint` | A critter it runs has needs stored six meadow hours behind the clock.      |
| `forget`     | It arrived first and another runner has been gone ten minutes.             |

Duties are data, so the sharing logic is tested without Firestore, and each duty is one small
write.

## Tuning

Every interval and limit above lives in `runnerSettings` in `@cribbit/models`, each documented
with what it trades. Shorter intervals cost more writes from every open tab; longer ones make
handovers slower and leave the clock running longer after everyone has gone. Today one tab running
three critters writes about 330 times an hour: 180 heartbeats, 120 clock stamps and 30 saved
needs. The rules read `staleAfterSeconds`, so changing that one needs the rules deployed too, and
the models tests check the values still fit together.

## Hosted cribs

A hosted crib is run by Cribbit's servers, which take part as runners of kind `server` under the
same rules. Players' apps only watch it. Still to come:

- **Billing.** A Stripe subscription sets the `hosted` claim on its owner, and lapsing clears it and
  turns the crib back to local.
- **The hosted runner.** A server process that picks up every hosted crib. With many cribs, servers
  would share cribs out between themselves the same way runners share critters.

## Still to come for local cribs

- **Running agents.** A runner will run its critters' agents and move them about the meadow,
  writing what it does through the same lease checks.
- **Not moving busy critters.** Once a critter's agent is mid-task on one computer, the sharing-out
  should leave it there until the task ends, rather than move it to balance the load.
- **Critters tied to a computer.** An agent working in one person's checkout can only run where that
  checkout is. A critter could name the runners able to run it.
- **Clock drift.** Liveness is judged by each computer's own clock, so one running far ahead keeps
  trying claims the rules refuse until the others' beats catch up. Measuring the offset from the
  runner's own heartbeat would remove that.
