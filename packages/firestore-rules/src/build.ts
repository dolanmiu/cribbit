import { stmt } from "@firestore-rules/core";
import { format } from "@firestore-rules/formatter";
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import RootRules from "./rules/index";

/**
 * Renders the rules model into `dist/firestore.rules`, which `firebase.json`
 * deploys and the tests load into the emulator. It does what the generator's
 * own CLI does, minus that CLI's CommonJS-only loader, so the rules stay ES
 * modules like the rest of the repository.
 */
const output = fileURLToPath(new URL("../dist/firestore.rules", import.meta.url));

const rules = new stmt.FirestoreRulesStatements([
  new stmt.FirestoreRulesStatementsComment(
    "!!! DO NOT EDIT !!!\nGenerated from packages/firestore-rules/src/rules by `npm run build`.",
  ),
  new stmt.FirestoreRulesVersionStatements(2),
  new stmt.FirestoreRulesServiceStatement(new RootRules()),
]);

mkdirSync(fileURLToPath(new URL("../dist", import.meta.url)), { recursive: true });
writeFileSync(output, format(rules.render()));
