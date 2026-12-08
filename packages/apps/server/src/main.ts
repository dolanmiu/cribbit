import { createRunnerWrites, runCrib } from "@cribbit/crib/firestore";

import { createCribHost } from "./cribHost";
import { watchHostedCribs } from "./hostedCribs";
import { serverRunner } from "./serverAccount";
import { connectServer } from "./services/firebase";
import { serverConfigFrom } from "./services/firebaseConfig";

/** How long a crib whose watch failed waits before it is run again. */
const retryAfterMs = 30_000;

const log = (line: string): void => {
  console.log(`${new Date().toISOString()} ${line}`);
};

/**
 * Runs every hosted crib until the server is told to stop. Stopping leaves
 * each crib, so its critters are free at once for the next server to take
 * on; a server that dies without stopping loses them the way any runner does,
 * when its heartbeats lapse.
 */
const main = async (): Promise<void> => {
  const db = await connectServer(serverConfigFrom(process.env));
  const writes = createRunnerWrites(db);
  const host = createCribHost({
    run: (cribId, onError) => runCrib(db, writes, cribId, serverRunner(), { onError }),
    retryAfterMs,
    log,
  });
  const shutdown = async (code: number): Promise<void> => {
    unwatch();
    await host.stop();
    log("Stopped");
    process.exit(code);
  };
  // Without the list of hosted cribs the server can't tell which to run, so
  // it stops, and whatever runs it starts it again.
  const unwatch = watchHostedCribs(db, host.host, (error) => {
    log(`Lost the list of hosted cribs: ${error instanceof Error ? error.message : String(error)}`);
    void shutdown(1);
  });

  process.once("SIGTERM", () => void shutdown(0));
  process.once("SIGINT", () => void shutdown(0));
  log("Running hosted cribs");
};

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
