// Healthcheck for the Firebase emulator container, run inside it by docker
// compose. It succeeds once the emulators can serve a test, and fails until then.
//
// An open port is not enough: the Hosting emulator has to be serving the web
// app, which it can only do once the compose file has mounted the app's e2e
// build. A stack started before that build exists serves an empty folder, and
// every test would fail on a blank page rather than on this.
//
// It goes on checking every emulator the suite talks to for as long as the
// container runs, so one that dies on its own, as the Firestore emulator's JVM
// does when the container runs out of memory, turns the container unhealthy
// rather than leaving every test to fail against it.
//
// It sets the exit code rather than calling `process.exit`, and lets the
// process end on its own once its requests have settled.

// The root of each emulator, which answers once it serves requests. Some answer
// it with an error status, having nothing there, which still shows they're up.
const emulatorUrls = [
  "http://localhost:9280/", // Auth
  "http://localhost:8280/", // Firestore
];

const webAppUrl = "http://localhost:5280/";

const answers = async (url: string, { mustSucceed = false } = {}): Promise<boolean> => {
  try {
    const response = await fetch(url);
    const body = await response.text();

    return mustSucceed ? response.ok && body.includes('<div id="root">') : true;
  } catch {
    return false;
  }
};

const answering = await Promise.all([
  ...emulatorUrls.map((url) => answers(url)),
  answers(webAppUrl, { mustSucceed: true }),
]);

process.exitCode = answering.includes(false) ? 1 : 0;
