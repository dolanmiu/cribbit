export { clockStopsAt, millisecondsPerMinute, minuteAt } from "./clock";
export {
  type CritterNeeds,
  findLowestNeed,
  lowBelow,
  type NeedKind,
  type NeedLevels,
  needOrder,
  needSpecs,
  statusDrain,
  tendBelow,
  tendUntil,
} from "./needs/needs";
export { needsAt } from "./needs/needsAt";
export { passMinute } from "./needs/passMinute";
export { assignCritters, byArrival, type HeldCritter } from "./runner/assignCritters";
export { createDutyPerformer } from "./runner/dutyPerformer";
export {
  nextOrder,
  nextTask,
  type StatusChange,
  statusChange,
  strandedTasks,
} from "./runner/taskQueue";
export {
  dutyKey,
  isLive,
  runnerDuties,
  type RunnerDuty,
  type RunnerIdentity,
} from "./runner/runnerDuties";
export type {
  QueuedTask,
  RunningCrib,
  SharedClock,
  StoredCritter,
  StoredRunner,
} from "./runningCrib";
