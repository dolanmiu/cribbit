import { answerOf, type HireSide, hireStanding, isLive, type StoredHire } from "@punktown/crib";

import type { InhabitedCrib } from "../../../crib/cribSnapshot";

const listed = new Intl.ListFormat("en-GB", { type: "conjunction" });

/** What a critter goes by, or what to call one that has left with a job still open. */
export const nameIn = (crib: Pick<InhabitedCrib, "critters">, critterId: string): string =>
  crib.critters.find(({ id }) => id === critterId)?.name ?? "A critter who has left";

/**
 * Where a hire stands, in a sentence, or `null` when there's nothing more to
 * say because both agreed. Each critter's own agent decides, on whichever
 * computer runs it, so an offer to one that's asleep waits until that's on.
 */
export const hireWords = (
  crib: Pick<InhabitedCrib, "critters" | "runners">,
  hire: StoredHire,
  nowMs: number,
): string | null => {
  const sides = (["manager", "hired"] as const).map((side: HireSide) => {
    const critter = crib.critters.find(({ id }) => id === hire[side]);

    return {
      name: nameIn(crib, hire[side]),
      answer: answerOf(hire, side),
      awake: crib.runners.some((runner) => runner.id === critter?.runner && isLive(runner, nowMs)),
    };
  });
  const said = sides.find(({ answer }) => answer?.agrees === false);

  if (said !== undefined) {
    return `${said.name} said no: ${said.answer?.why ?? ""}`;
  }

  if (hireStanding(hire) === "hired") {
    return null;
  }

  const waiting = sides.filter(({ answer }) => answer === null);
  const asleep = waiting.filter(({ awake }) => !awake);
  const named = (critters: typeof sides) => listed.format(critters.map(({ name }) => name));

  return [
    `Waiting for ${named(waiting)} to decide.`,
    asleep.length === 0
      ? null
      : asleep.length === 1
        ? `${named(asleep)} is asleep until its computer is on.`
        : `${named(asleep)} are asleep until their computers are on.`,
  ]
    .filter((part) => part !== null)
    .join(" ");
};
