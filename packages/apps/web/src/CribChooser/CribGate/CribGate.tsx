import { useCallback, useMemo } from "react";

import type { TaskAsks } from "@punktown/core/ui/critters/TaskForm";
import { firstOrder, minuteAt, nextOrder, tankOf } from "@punktown/crib";
import { isTreasure, type ReviewVerdict } from "@punktown/models";

import type { Account } from "../../account/account";
import { useSignedIn } from "../../account/AccountContext";
import { ComputerCheckouts } from "../../checkouts/ComputerCheckouts";
import { useThisComputer } from "../../checkouts/thisComputer";
import type { CritterHires, InhabitedCrib, OpenCrib, PieceViews } from "../../crib/cribSnapshot";
import type { CribStore } from "../../crib/cribStore";
import { useCribRunner } from "../../crib/runner/useCribRunner";
import { type CribState, useCrib } from "../../crib/useCrib";
import { useOwnersTimeZone } from "../../crib/useOwnersTimeZone";
import { IsometricRtsDemo } from "../../IsometricRtsDemo";
import { MeadowNotice, MeadowPage } from "../../MeadowBackdrop/MeadowBackdrop";
import { MeadowCard } from "../../MeadowBackdrop/MeadowCard/MeadowCard";
import { useCribChoice } from "../CribChoiceContext";

const notices: Readonly<Record<Exclude<CribState["kind"], "open" | "gone">, string>> = {
  opening: "Opening your town…",
  failed: "Your town couldn't be opened. Check your connection, then refresh to try again.",
  empty: "Nobody lives in this town yet.",
};

/** Reports a write the crib turned down, which leaves the meadow as it was. */
const reportFailedWrite = (error: unknown) => {
  console.error("A change to the town didn't save.", error);
};

type CribGateProps = {
  readonly cribs: CribStore;
  /** The crib they chose last, opened while they're still in it. */
  readonly preferred: string | null;
};

/**
 * Opens one of the signed-in person's cribs before the meadow shows it, so
 * the stage only ever draws a crib Firestore has reported. Someone taken out
 * of the crib while it's open is told so, and sent on to their own.
 */
export const CribGate = ({ cribs, preferred }: CribGateProps) => {
  const { account } = useSignedIn();
  const { people, openCrib } = useCribChoice();
  const { uid } = account;
  const isMember = useCallback(
    async (cribId: string) => (await people.listCribs(uid)).some((crib) => crib.cribId === cribId),
    [people, uid],
  );
  const state = useCrib(cribs, account, preferred, isMember);

  if (state.kind === "gone") {
    return (
      <MeadowPage>
        <MeadowCard
          action={{ label: "Go to your town", onPress: () => openCrib(null) }}
          lede="Its owner may have taken you out of it, or you left it in another window."
          note=""
          title="You're no longer in this town"
        />
      </MeadowPage>
    );
  }

  if (state.kind !== "open") {
    return <MeadowNotice>{notices[state.kind]}</MeadowNotice>;
  }

  return <OpenMeadow account={account} crib={state.crib} cribs={cribs} />;
};

type OpenMeadowProps = {
  account: Account;
  crib: InhabitedCrib;
  cribs: CribStore;
};

/**
 * The meadow over an open crib, writing every change back for everyone in it
 * to see. While it is open, this tab is one of the computers running the crib,
 * and in the desktop app, so is each checkout it runs.
 */
const OpenMeadow = ({ account, crib, cribs }: OpenMeadowProps) => {
  const { cribId, purse, larder, clock, tanks } = crib;
  const { uid } = account;
  const computer = useThisComputer();

  useCribRunner(cribs, crib, account);
  useOwnersTimeZone(cribs, crib, uid);
  // Apart from the rest, which change as the crib does: an open view follows its reading through these.
  const views = useMemo(
    (): PieceViews => ({
      follow: (furnitureId, onChange) =>
        cribs.views.watchReading(cribId, furnitureId, onChange, reportFailedWrite),
      ask: (view, older) => cribs.views.ask(cribId, uid, view, older),
      takeDown: (view) => cribs.views.remove(cribId, view),
    }),
    [cribs, cribId, uid],
  );
  const hires = useMemo(
    (): CritterHires => ({
      offer: (manager, hired, job) =>
        cribs.hires.offer(cribId, uid, { offerId: crypto.randomUUID(), manager, hired, job }),
      end: (manager, hired) => {
        cribs.hires.end(cribId, manager, hired).catch(reportFailedWrite);
      },
    }),
    [cribs, cribId, uid],
  );
  const writes = useMemo(
    (): Omit<OpenCrib, "crib" | "queueTask" | "reviewTask"> => ({
      setClock: (clock) => {
        cribs.setClock(cribId, clock).catch(reportFailedWrite);
      },
      editPlan: (action) => cribs.editPlan(cribId, uid, action),
      restorePlan: (change) => cribs.restorePlan(cribId, uid, change),
      setHosting: (hosting) => cribs.setHosting(cribId, hosting),
      setTaskLimit: (minutes) => cribs.setTaskLimit(cribId, minutes),
      setMergeOnAccept: (on) => cribs.setMergeOnAccept(cribId, on),
      answerQuestion: (critterId, questionId, answer) =>
        cribs.answerQuestion(cribId, critterId, questionId, answer, uid),
      addPlugin: (plugin) => cribs.addPlugin(cribId, uid, { id: crypto.randomUUID(), ...plugin }),
      removePlugin: (pluginId) => {
        cribs.removePlugin(cribId, pluginId).catch(reportFailedWrite);
      },
      writeBrief: (critterId, brief) => cribs.briefs.write(cribId, uid, critterId, brief),
      editSchedule: async (critterId, edit) => {
        await cribs.schedules.change(cribId, uid, critterId, edit);
      },
      writeMemory: (critterId, text) => cribs.memories.write(cribId, uid, critterId, text),
      views,
      hires,
      limitFreeWill: async (critterId, dailyLimit) => {
        await cribs.freeWills.change(cribId, uid, critterId, { kind: "limit", dailyLimit });
      },
      withdrawTask: (taskId) => {
        cribs.withdraw(cribId, taskId).catch(reportFailedWrite);
      },
      tellTask: (taskId, text) => cribs.tell(cribId, taskId, { text, uid }),
      stopTask: (taskId) => {
        cribs.askToStop(cribId, taskId, uid).catch(reportFailedWrite);
      },
      undoTask: (taskId) => {
        cribs.askToUndo(cribId, taskId, uid).catch(reportFailedWrite);
      },
      // A treasure stands under its own kind, so a crib only ever has one of each.
      placeFurniture: (piece) => {
        const id = isTreasure(piece.kind) ? piece.kind : crypto.randomUUID();

        cribs
          .placeFurniture(cribId, uid, { id, ...piece }, purse, minuteAt(clock, Date.now()))
          .catch(reportFailedWrite);
      },
      moveFurniture: (id, setting) => {
        cribs.moveFurniture(cribId, id, setting).catch(reportFailedWrite);
      },
      removeFurniture: (id) => {
        cribs.removeFurniture(cribId, id, uid).catch(reportFailedWrite);
      },
      orderGroceries: (basket) => cribs.orderGroceries(cribId, uid, basket, purse, larder),
      sendCritter: (critterId, furnitureId, errand) =>
        cribs.sendCritter(cribId, uid, critterId, furnitureId, errand),
      keepTank: (furnitureId, care) =>
        cribs.keepTank(
          cribId,
          uid,
          furnitureId,
          care,
          minuteAt(clock, Date.now()),
          tankOf(tanks, furnitureId),
        ),
      buyPetSupplies: (basket) => cribs.buyPetSupplies(cribId, uid, basket, purse),
      plant: (furnitureId, plant) => cribs.plant(cribId, uid, furnitureId, plant),
      takeOutPlant: (furnitureId, plant) => cribs.takeOutPlant(cribId, uid, furnitureId, plant),
      adoptPet: (species, coat, name) =>
        cribs.adoptPet(
          cribId,
          uid,
          { id: crypto.randomUUID(), name, species, coat },
          minuteAt(clock, Date.now()),
          purse,
        ),
      renamePet: (petId, name) => cribs.renamePet(cribId, uid, petId, name),
    }),
    [cribs, cribId, uid, purse, larder, clock, tanks],
  );
  // A new task goes to the back of the critter's queue as this player last saw it.
  const queueTask = useCallback(
    (critterId: string, title: string, asks?: TaskAsks) =>
      cribs.queue(cribId, {
        id: crypto.randomUUID(),
        critterId,
        title,
        order: nextOrder(crib, critterId),
        createdBy: uid,
        agent: asks?.agent ?? null,
        scout: asks?.scout ?? false,
        pullRequest: asks?.pullRequest ?? false,
      }),
    [cribs, cribId, uid, crib],
  );

  // Work sent back goes first in its critter's queue as this player last saw it.
  const reviewTask = useCallback(
    async (taskId: string, verdict: ReviewVerdict, followUp: string | null) => {
      const critterId = crib.tasks.find(({ id }) => id === taskId)?.critterId ?? null;

      await cribs.review(cribId, taskId, {
        verdict,
        uid,
        followUp:
          followUp === null || critterId === null
            ? null
            : { id: crypto.randomUUID(), title: followUp, order: firstOrder(crib, critterId) },
      });
    },
    [cribs, cribId, uid, crib],
  );

  const meadow = (
    <IsometricRtsDemo crib={crib} queueTask={queueTask} reviewTask={reviewTask} {...writes} />
  );

  return computer === null ? (
    meadow
  ) : (
    <ComputerCheckouts account={account} computer={computer} crib={crib} cribs={cribs}>
      {meadow}
    </ComputerCheckouts>
  );
};
