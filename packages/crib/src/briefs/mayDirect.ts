import { isLive } from "../runner/runnerDuties";
import type { RunningCrib } from "../runningCrib";

/**
 * Whether `uid` may direct a critter's agent at `nowMs`, by saying who it is
 * or when it works, as the rules have it: the person whose computer runs the
 * critter now, and while none does, whoever `written` says wrote it last.
 */
export const mayDirect = (
  crib: Pick<RunningCrib, "critters" | "runners">,
  critterId: string,
  written: { readonly writtenBy: string } | null,
  uid: string,
  nowMs: number,
): boolean => {
  const held = crib.critters.find(({ id }) => id === critterId)?.runner ?? null;
  const runner = crib.runners.find(({ id }) => id === held);

  return runner !== undefined && isLive(runner, nowMs)
    ? runner.uid === uid
    : written?.writtenBy === uid;
};

/**
 * What a critter goes by at `nowMs` of all that's `written` to direct one, or
 * `null` when it has none of its own: only its own person's word counts.
 * While a computer runs the critter, that's whoever's computer it is, and
 * otherwise whoever wrote it last.
 */
export const goesBy = <Written extends { readonly critterId: string; readonly writtenBy: string }>(
  crib: Pick<RunningCrib, "critters" | "runners">,
  written: readonly Written[],
  critterId: string,
  nowMs: number,
): Written | null => {
  const held = crib.critters.find(({ id }) => id === critterId)?.runner ?? null;
  const runner = crib.runners.find(({ id }) => id === held);
  const own = written.find((each) => each.critterId === critterId) ?? null;

  return runner !== undefined && isLive(runner, nowMs) && runner.uid !== own?.writtenBy
    ? null
    : own;
};
