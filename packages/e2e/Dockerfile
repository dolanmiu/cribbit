# cspell:words temurin
FROM eclipse-temurin:25-jre AS java-source

# The firebase-tools release the lockfile pins, which the Firestore rules tests
# and the terminal's end-to-end test start their emulators with, so every suite
# checks the rules against the same emulator. Read in a stage of its own: the
# install below is then rebuilt only when that version changes, not whenever
# the lockfile does.
FROM node:24-slim AS firebase-tools-version
COPY package-lock.json ./
RUN node -p "require('./package-lock.json').packages['node_modules/firebase-tools'].version" \
  > /firebase-tools-version

FROM node:24-slim

# The Firestore emulator runs on the JVM.
COPY --from=java-source /opt/java/openjdk /opt/java/openjdk
ENV JAVA_HOME=/opt/java/openjdk
ENV PATH="${JAVA_HOME}/bin:${PATH}"

COPY --from=firebase-tools-version /firebase-tools-version /tmp/firebase-tools-version
RUN npm install -g --no-audit --no-fund "firebase-tools@$(cat /tmp/firebase-tools-version)"

# Downloaded here rather than at start, so a stack starts without reaching the
# internet.
RUN firebase setup:emulators:firestore && firebase setup:emulators:ui

WORKDIR /app

# PunkTown's own Firebase configuration, rules and indexes, at the paths it
# names them by. No `.firebaserc`: the stack runs as a demo project, which
# exists only in the emulators.
COPY firebase.json ./
COPY packages/firestore-rules/dist/firestore.rules ./packages/firestore-rules/dist/
COPY packages/firestore-rules/firestore.indexes.json ./packages/firestore-rules/

# The compose healthcheck, which waits for the app to be served rather than for
# a port to open.
COPY packages/e2e/emulator-healthcheck ./emulator-healthcheck

# Every emulator listens on all interfaces, so the ports docker publishes reach
# it, and on the port the suite and the web app's e2e build expect, apart from
# the ones `npm run emulators` uses. The Hosting emulator serves that build,
# which the compose file mounts from the checkout, and not the old address's
# redirect.
RUN node -e " \
  const fs = require('fs'); \
  const cfg = JSON.parse(fs.readFileSync('firebase.json', 'utf8')); \
  const at = (port) => ({ host: '0.0.0.0', port }); \
  cfg.emulators = { \
    auth: at(9280), \
    firestore: at(8280), \
    hosting: at(5280), \
    ui: { enabled: true, ...at(4280) }, \
    singleProjectMode: true, \
  }; \
  const { site, ...app } = cfg.hosting.find(({ site }) => site === 'punktown'); \
  cfg.hosting = { ...app, public: 'packages/apps/web/dist-e2e' }; \
  fs.writeFileSync('firebase.json', JSON.stringify(cfg, null, 2)); \
  "

CMD ["firebase", "emulators:start", "--project", "demo-punktown", "--only", "auth,firestore,hosting"]
