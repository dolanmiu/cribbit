import type { RunningCrib } from "@punktown/crib";
import type { CribListing, NewTask, TaskReviewing } from "@punktown/crib/firestore";
import type { PermissionAnswer } from "@punktown/models";

/** Who is signed in, as far as the popup needs to know. */
export type Account = {
  readonly uid: string;
};

/**
 * Everything the popup does beyond drawing itself: Firebase, and the parts of
 * Chrome it reaches. It is one seam so the popup's tests hand it a fake rather
 * than mocking Firebase and Chrome, as the web app's `Accounts` and
 * `CribStore` let its tests do.
 */
export type PopupBackend = {
  /** Calls back with who is signed in once Auth knows, and whenever it changes. */
  watchAccount(onChange: (account: Account | null) => void): () => void;
  /** Opens the web app's connect page in a tab, which signs the extension in. */
  signIn(): Promise<void>;
  signOut(): Promise<void>;
  /** Every crib `uid` is in, the one joined first first. */
  listCribs(uid: string): Promise<readonly CribListing[]>;
  /** The crib chosen last, kept for the toolbar's count as well as the next popup. */
  chosenCrib(): Promise<string | null>;
  chooseCrib(cribId: string): Promise<void>;
  watchCrib(
    cribId: string,
    onChange: (crib: RunningCrib) => void,
    onError: (error: unknown) => void,
  ): () => void;
  queueTask(cribId: string, task: NewTask): Promise<void>;
  /** Looks finished work over, once; says whether this verdict was the one that landed. */
  reviewTask(cribId: string, taskId: string, reviewing: TaskReviewing): Promise<boolean>;
  answerQuestion(
    cribId: string,
    critterId: string,
    questionId: string,
    answer: PermissionAnswer,
    uid: string,
  ): Promise<void>;
  /** Counts the critters waiting on someone onto the toolbar button. */
  showWaiting(count: number): void;
  /** Opens the web app, where the crib's whole meadow is. */
  openMeadow(): void;
};
