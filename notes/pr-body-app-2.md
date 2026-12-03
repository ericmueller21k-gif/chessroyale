## Never wait forever: the page, the API, the splash and a screen that didn't load

PR 2 of the app audit's fixes (`review/fable-app`, issues 2, 3 and 7; brief `notes/briefs/app-audit-fixes.md`). Branch `claude/app-timeouts`. Targeted lane, effort high. The socket code in `net.ts` is not touched (PR 1 replaces it).

**What changed**
- **The page (`sw-template.js`, `openPage`).** The service worker still asks the network first, so an update shows on the next open. If the network hasn't answered within `APP_CACHE.pageWaitMs` (3 s), it opens the kept copy. A first visit, with nothing kept, still waits for the network. An answer that does come (an error page, the gate's redirect) is still passed on as before.
- **`api()` has a time limit.** It is `FRONT_DOOR.apiTimeoutMs` (15 s) unless the caller passes its own `signal`. No caller today needs longer. A request that times out shows "HunChess didn't answer. Check your connection and try again." and counts as offline (`failureOf`). If the body stops arriving mid-read, that counts as a timeout too.
- **The splash waits 4 s (`FRONT_DOOR.splashWaitMs`).** After that, home shows as offline, with Try again where the account shows, as it already does after a failed load. The load keeps going to its own limit (20 s) and fills in the account if it answers.
- **A screen that didn't load says so (`lazy.tsx`).** It shows "This screen didn't load. Check your connection and try again." with a Try again button. The screen uses the app's existing error-screen styles; the only new CSS caps and centers the button on a computer. Try again loads the screen again. If it still fails and the device isn't offline, the page loads again and keeps its place. `stale.ts` now reloads by itself after a second failure on the same build only on a screen with a place (Boss Battle, the town: #942). Before, a failure on the way into a match from home reloaded to home with no word.
- **The crate opening's 400 ms still is counted from what the player sees (`CrateOpenStage.tsx`).** It was counted from the time of the frame after the strip first showed. When drawing the newly shown strip ran long on a phone, that frame time came before the drawing finished, and the still came up to 35 ms short (`crate-banner.spec:15` measured 364 and 377 on this PR, and 384 on main). It is now counted from the moment that frame's work is done, and the sounds, which were already timed that way, land with it. 20 openings now measure 404 to 417 ms (before: 379 to 414); the check is unchanged. `shop.spec:1596` (Boingo's crate) passes 5 of 5.

**Measured** (the audit's probes, local build, headless Chromium at 390 × 844 with 4x CPU on Slow 4G; `load.cjs 4 slow4g`, `chunk-fail.cjs`):

| | main (`0a3ca68d`) | this branch |
| --- | --- | --- |
| Return visit, connection silent | nothing drawn in 30 s (the page never committed) | committed 3.0 s, first paint 3.1 s, home 7.5 s |
| Match chunk fails on the way in (PLAY, Bots) | reloaded to home, no word | "This screen didn't load" + Try again, no reload; Try again with the connection back: the match in 1.6 s, same page |
| First visit | first paint 2.0 s, home 5.1 s, 746 kB | first paint 1.9 s, home 4.6 s, 746 kB |
| Return visit (service worker) | home 0.68 s | home 0.66 s |
| Return visit, offline | home 0.45 s | home 0.38 s |
| Offline solo boss battle | plays | plays |

The first-visit and return-visit rows are within run-to-run noise. Nothing on those paths changed.

**Player-visible changes**
- On a connection that has stopped answering, the app opens from the copy it keeps after 3 s, and home shows after about 4 s more as offline. Before, it showed a blank page.
- A screen that fails to load shows "This screen didn't load. Check your connection and try again." with a Try again button. Stills (phone and computer): `notes/mockups/app-timeouts/load-failed-phone.png`, `load-failed-computer.png`.
- A request that times out shows "HunChess didn't answer. Check your connection and try again." wherever that screen already shows the request's error.

**Proof:** `npm run typecheck` passes, and so do the app's unit tests (233 files, 3,353 tests). Local e2e (phone): `install.spec` (the 2 new checks, plus "installable"); `xp.spec`'s two stale-file tests ("Resume whose game won't load", "a file dropped with no deploy…": #942's reload still lands on Boss Battle); `town.spec`'s three "a deploy landed" tests; and `solo.spec:80` and `:167`. All 10 pass. The 2 new checks fail on main's build and pass here. CI runs every spec: `sw-template.js`, `lazy.tsx` and `vite.config.ts` are shared foundations.

**Changed checks (old → new):** none changed or removed. Added:
- `app/test/sw-versions.test.ts`: a silent network gets the kept page once the wait is over; a quick answer is the network's; a first visit waits.
- `app/test/account-load.test.ts`: the splash gives up after its wait and a late answer fills the account in; an answer in time is shown at once; `api()`'s default limit gives "offline" in readable words; a caller's own signal replaces the default.
- `app/test/stale.test.ts`: a second same-build failure with no place doesn't reload; Try again (`reloadOnTap`) reloads at once and keeps the place.
- `e2e/install.spec.ts`: two new checks. On a silent return visit, home shows within 15 s (and not before the 3 s wait, which proves the silence held). When the match's chunk fails, the notice shows with no reload, and Try again brings the screens in.

**Docs:** `docs/decisions/2026-12-03-never-wait-forever.md`; `docs/areas/ops.md` (a deploy and open tabs) and `docs/areas/accounts.md` (when your account doesn't load).

**Calls made (in the decision):** 15 s for `api()` and 4 s for the splash. A late account answer can still change home: the account appears, or the landing page for a signed-out visitor where online play needs a sign-in. That only happens on a load that takes between 4 and 20 s, and it is better than a splash with no end. Only screens show the notice. A piece inside a screen (the boss select's stage figure) stays out of the way and is asked for again next time.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvkAps9jW3WyHcFK6t
