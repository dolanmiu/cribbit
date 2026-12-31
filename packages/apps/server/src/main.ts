import { randomUUID } from "node:crypto";

import { createRunnerWrites, runCrib } from "@punktown/crib/firestore";

import { createCribHost } from "./cribHost";
import { watchHostedCribs } from "./hostedCribs";
import { serverRunner } from "./serverAccount";
import { joinRoster } from "./serverRoster";
import { connectServer } from "./services/firebase";
import { serverConfigFrom } from "./services/firebaseConfig";
import { cribsFor } from "./shareOut";

/** How long a crib whose watch failed waits before it is run again. */
const retryAfterMs = 30_000;

const log = (line: string): void => {
  console.log(`${new Date().toISOString()} ${line}`);
};

const reasonOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/**
 * Runs its share of the hosted cribs until the server is told to stop: the
 * servers on the roster share them out between themselves, so however many
 * run, each crib is run by one. It hosts nothing until it knows both which
 * cribs are hosted and who else is running, so a server starting up never
 * runs every crib for a moment. Stopping leaves each crib, so its critters
 * are free at once, and the roster, so the others take its cribs on at once;
 * a server that dies without stopping loses both the way any runner does,
 * when its heartbeats lapse.
 */
const main = async (): Promise<void> => {
  const db = await connectServer(serverConfigFrom(process.env));
  const writes = createRunnerWrites(db);
  const serverId = randomUUID();
  const host = createCribHost({
    run: (cribId, onError) => runCrib(db, writes, cribId, serverRunner(), { onError }),
    retryAfterMs,
    log,
  });
  let hosted: readonly string[] | null = null;
  let servers: readonly string[] | null = null;
  const share = (): void => {
    if (hosted !== null && servers !== null) {
      host.host(cribsFor(serverId, servers, hosted));
    }
  };
  const shutdown = async (code: number): Promise<void> => {
    unwatch();
    await host.stop();
    await roster
      .leave()
      .catch((error: unknown) => log(`Couldn't leave the roster: ${reasonOf(error)}`));
    log("Stopped");
    process.exit(code);
  };
  // Without the roster or the list of hosted cribs the server can't tell
  // which to run, so it stops, and whatever runs it starts it again.
  const roster = joinRoster(db, serverId, {
    onChange: (running) => {
      servers = running;
      share();
    },
    onError: (error) => {
      log(`Lost the roster of servers: ${reasonOf(error)}`);
      void shutdown(1);
    },
    log,
  });
  const unwatch = watchHostedCribs(
    db,
    (cribIds) => {
      hosted = cribIds;
      share();
    },
    (error) => {
      log(`Lost the list of hosted towns: ${reasonOf(error)}`);
      void shutdown(1);
    },
  );

  process.once("SIGTERM", () => void shutdown(0));
  process.once("SIGINT", () => void shutdown(0));
  log(`Running its share of the hosted towns, as server ${serverId}`);
};

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
