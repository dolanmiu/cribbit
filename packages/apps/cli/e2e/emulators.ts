import { initializeApp } from "firebase/app";
import {
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  initializeAuth,
  updateProfile,
} from "firebase/auth";
import {
  collection,
  connectFirestoreEmulator,
  doc,
  type Firestore,
  getDoc,
  getDocs,
  getFirestore,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from "firebase/firestore";

import type { CritterDocument, TaskDocument } from "@punktown/models";
import { cribChildPath, cribPath, mainPlanId } from "@punktown/models";

import { fileSession } from "../src/account/fileSession";
import { sessionFile } from "../src/services/firebase";

/**
 * The made-up project the emulators run, which the terminal under test is
 * built for. A `demo-` project has no real one behind it, so nothing here can
 * reach Firebase itself.
 */
export const demoProject = {
  apiKey: "demo-key",
  authDomain: "demo-punktown.firebaseapp.com",
  projectId: "demo-punktown",
  storageBucket: "demo-punktown.appspot.com",
  messagingSenderId: "0",
  appId: "demo-app",
};

/** Someone signed in to the emulators, as the meadow sees them. */
export type Person = { readonly db: Firestore; readonly uid: string };

/**
 * Signs a new person up and in, keeping their session in `configDir` as the
 * terminal does, so a terminal started with that folder is already signed in
 * as them and needs no browser. Each file of tests signs up someone of its own.
 */
export const signUp = async (configDir: string, email = "sam@example.com"): Promise<Person> => {
  const app = initializeApp(demoProject);
  const auth = initializeAuth(app, { persistence: fileSession(sessionFile(configDir)) });
  const db = getFirestore(app);

  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);

  const { user } = await createUserWithEmailAndPassword(auth, email, "a-password");

  // Saved in the session too, as the name the terminal greets them by.
  await updateProfile(user, { displayName: "Sam" });

  return { db, uid: user.uid };
};

/** A crib of their own for `person`, as the web app founds one, with nobody in it yet. */
export const foundCrib = async ({ db, uid }: Person): Promise<string> => {
  const cribId = doc(collection(db, "cribs")).id;
  const stamp = serverTimestamp();
  const batch = writeBatch(db);

  batch.set(doc(db, cribPath(cribId)), {
    name: "Test Meadow",
    ownerUid: uid,
    createdAt: stamp,
    hosting: "local",
    clock: { minute: 480, speed: "play", setAt: stamp, keptAt: stamp },
    timeZone: "UTC",
    taskLimitMinutes: null,
    mergeOnAccept: false,
  });
  batch.set(doc(db, cribChildPath(cribId, "members", uid)), {
    uid,
    role: "owner",
    displayName: "Sam",
    photoUrl: null,
    joinedAt: stamp,
    invite: null,
  });
  batch.set(doc(db, cribChildPath(cribId, "plans", mainPlanId)), {
    land: {},
    blocks: {},
    paths: {},
    nodes: {},
    walls: {},
    openings: {},
    nextId: 1,
    updatedBy: uid,
    updatedAt: stamp,
  });
  await batch.commit();

  return cribId;
};

/** Every critter in the crib, by id. */
export const crittersOf = async (
  { db }: Person,
  cribId: string,
): Promise<Map<string, CritterDocument>> => {
  const { docs } = await getDocs(collection(db, cribChildPath(cribId, "critters")));

  return new Map(docs.map((critter) => [critter.id, critter.data() as CritterDocument]));
};

/** A task as it stands, or `null` before it's written. */
export const taskOf = async (
  { db }: Person,
  cribId: string,
  taskId: string,
): Promise<TaskDocument | null> => {
  const stored = await getDoc(doc(db, cribChildPath(cribId, "tasks", taskId)));

  return stored.exists() ? (stored.data() as TaskDocument) : null;
};

/** The id of the task titled `title`, once there is one. */
export const taskTitled = async (
  { db }: Person,
  cribId: string,
  title: string,
): Promise<string | null> => {
  const { docs } = await getDocs(
    query(collection(db, cribChildPath(cribId, "tasks")), where("title", "==", title)),
  );

  return docs[0]?.id ?? null;
};
