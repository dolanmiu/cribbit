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

/**
 * The most the rules may come to, in bytes. Firebase refuses rules whose
 * compiled form is over 250 KB, and only as a deploy makes them live, with an
 * error that says something else ("409, Release already exists"). The
 * compiled form can't be measured here, but it's twice this text at most
 * (1.87 times it when last measured), so holding the text to this fails the
 * build long before a deploy would.
 *
 * It holds every name and path in full wherever it's written, so when the
 * rules outgrow this, move what's written out more than once into a rules
 * function, as `prices.ts` does.
 */
const largest = 120_000;

const rules = new stmt.FirestoreRulesStatements([
  new stmt.FirestoreRulesStatementsComment(
    "!!! DO NOT EDIT !!!\nGenerated from packages/firestore-rules/src/rules by `npm run build`.",
  ),
  new stmt.FirestoreRulesVersionStatements(2),
  new stmt.FirestoreRulesServiceStatement(new RootRules()),
]);

mkdirSync(fileURLToPath(new URL("../dist", import.meta.url)), { recursive: true });

const text = format(rules.render());
const size = Buffer.byteLength(text);

writeFileSync(output, text);

if (size > largest) {
  throw new Error(
    `The rules come to ${size} bytes, over the ${largest} that are sure to deploy. ` +
      "Move what's written out more than once into a rules function.",
  );
}
