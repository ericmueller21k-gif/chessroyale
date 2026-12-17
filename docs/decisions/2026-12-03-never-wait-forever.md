# Never wait forever: the page, the API, the splash and a screen that didn't load (Dec 3, 2026)

The app audit (`review/fable-app`, issues 2, 3 and 7; the director's brief `notes/briefs/app-audit-fixes.md`, PR 2) measured a return
visit on a connection that has stopped answering: nothing drawn in 30 s. A match's chunk that failed twice reloaded the page to home
with no word. Most `api()` requests had no time limit.

- **The page (`sw-template.js`, `openPage`):** the network first, as before, so an update shows on the next open. With no answer within
  `APP_CACHE.pageWaitMs` (3 s) the kept copy opens. A first visit (nothing kept) still waits. An answer is still never replaced, so the
  gate's redirect passes through. A gate that answers only after 3 s opens the kept app, and its first `/api/*` call finds the gate.
- **The API (`api()`):** `FRONT_DOOR.apiTimeoutMs` (15 s) unless the caller passes its own `signal`. None of today's callers needs
  longer (each is one D1 read or write, a Stripe session at most). A request given up says "HunChess didn't answer. Check your
  connection and try again." and counts as offline.
- **The splash:** `FRONT_DOOR.splashWaitMs` (4 s), then home as offline, saying so where the account shows. The load keeps going
  (`accountTimeoutMs`, 20 s) and fills the account in if it answers. Our call: a late answer can change home (the account appears, or
  the landing page for a signed-out visitor where online play needs a sign-in). That is rare (a load between 4 and 20 s) and better than
  a splash with no end.
- **A screen that didn't load (`lazy.tsx`):** it says "This screen didn't load. Check your connection and try again." with Try again,
  drawn as the app's error screen is (no new styles but the button's width on a computer). Try again loads it again; if it still fails
  and the device isn't offline, the page loads again, keeping its place. A second failure on the same build reloads by itself only on a
  screen with a place (Boss Battle, the town), as #942 needed.

Checks: `app/test/sw-versions.test.ts`, `account-load.test.ts`, `stale.test.ts`; `e2e/install.spec.ts` (the two probes as tests).
