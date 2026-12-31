/**
 * Where the suite reaches the stack. Every address is the IPv4 loopback rather
 * than `localhost`, which can resolve to IPv6 first, where nothing listens.
 * The ports are the stack's own (see `docker-compose.yml`), which the web app's
 * e2e build is made for too (`packages/apps/web/.env.e2e`).
 */

/**
 * The stack's project. A `demo-` project exists only in the emulators, so
 * nothing the suite does can reach a real one.
 */
export const firebaseProjectId = "demo-punktown";

export const authEmulatorHost = "127.0.0.1:9280";
export const firestoreEmulatorHost = "127.0.0.1:8280";

/**
 * The API key the e2e build of the web app carries. The Auth emulator accepts
 * any key, but its endpoints still require one.
 */
export const apiKey = "demo-api-key";

/**
 * The bearer token every emulator accepts as the admin, bypassing the security
 * rules, so a test can read what the app wrote without being in the crib.
 */
export const emulatorAdminToken = "owner";

export const firestoreBase = `http://${firestoreEmulatorHost}/v1/projects/${firebaseProjectId}/databases/(default)/documents`;
