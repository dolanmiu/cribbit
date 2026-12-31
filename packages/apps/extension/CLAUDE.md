# Chrome extension

The Manifest V3 extension: a popup onto someone's crib, and a toolbar badge
counting the critters waiting on someone to answer them or look their work
over. Keep extension-specific
browser APIs and permissions here, and add only the permissions a concrete
feature needs (today `alarms`, `notifications` and `storage`).

`vite.config.ts` builds the popup (`index.html`, `src/Main.tsx`) and the
background service worker (`src/background/background.ts`, emitted as
`background.js`), and writes `manifest.json` from `src/manifest.ts`. It reads
the web app's `.env` files (`envDir`), so the Firebase settings and
`VITE_FIREBASE_EMULATORS` are the web app's own. `VITE_PUNKTOWN_WEB_URL` names
the web app the build signs in through (the public one unless set); it goes
into the code and into the manifest's `externally_connectable`, the one site
allowed to message the extension. `npm run dev` rebuilds `dist/` on change for
Chrome to load unpacked; there is no dev server, since the popup needs Chrome's
APIs.

- **Signing in.** Google won't sign in inside an extension, so the popup opens
  the web app's `/connect?app=extension&extension=…&state=…` in a tab, keeping
  the one-off code in `chrome.storage.session`. The page messages the token to
  the extension; `src/background/takeSignIn.ts` accepts only the web app's
  origin with that code (`tokenFrom` in `src/signIn`), signs in and spends the
  code. Auth is `firebase/auth/web-extension`, which loads no remote code and
  keeps the session in IndexedDB, shared by the popup and the background.
- **The background** (`startBackground`) also counts the waiting critters
  (`waitingCount` from `@punktown/crib`) of the crib chosen last onto the badge:
  on a one-minute alarm, when another crib is chosen, and after a sign-in, one
  look at a time. Each look also tells of what newly waits (`waitingOn`) with
  a notification, taken away once it's over (`src/chrome/notifications.ts`),
  keeping what it told in session storage; what waits when a crib is first
  looked at is left to the badge. A question from a critter with an agent
  gets **Allow once** and **Don't allow** buttons, never **Always allow**;
  a button answers it from the background (`answerFromNotification`, over
  the lite build, with `answerQuestion`'s checks), or opens the popup when
  it can't, as signed out. It
  reads only the tasks without a review, since finished work piles up, and
  reads with `firebase/firestore/lite` and `@punktown/crib/firestore/read`,
  because a service worker can't hold the full SDK's live connection; keep the
  full SDK out of it.
- **The popup** (`src/popup`) talks to Firebase and Chrome only through
  `PopupBackend`, made for real by `createChromeBackend`, so its React Testing
  Library tests hand it a fake. It reads the crib live with the full Firestore
  and writes through `@punktown/crib`'s writes, as the meadow does. It shares
  the portrait, question prompt, review prompt, task form and the meadow's
  theme with the web app through `@punktown/core`.

Background tests stub the `chrome` global with `src/chrome/fakeChrome.test-utils.ts`
and run the lite SDK on `@punktown/crib`'s in-memory Firestore.
