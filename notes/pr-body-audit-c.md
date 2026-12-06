## Audit C: small app bugs (audit pass 3, items 29, 30, 31, 36)

Branch `claude/audit-c-app-bugs`. Each item was checked on main 653857b9 first. Three were real and are fixed, one commit each with a
test that fails before its fix and passes after. Item 36 was stale on the app and is reported (a test pins its case). Calls:
`docs/decisions/2026-12-06-audit-c.md`.

**Lane:** targeted, as briefed. `node scripts/impact.mjs --diff` hints the full lane because `account.ts` is sign-in code; the change
there is a guard on which load writes the account, no sign-in logic. The director decides. `sw-template.js` is a shared foundation,
so the PR's e2e run is the whole suite anyway.

### What changed
- **29 `loadAccount` (app/account.ts), real, fixed.** A stale first load (a silent connection) whose failure arrived after Try again
  had signed you in wrote "offline" over the account. Every set after an await now checks it's still the latest load; a load a later
  one replaced returns the latest load's promise, so a caller awaiting Try again (and the gate's own retry) still sees the account
  loaded. Test: `account-load.test.ts`, "a stale load failing after a later one loaded never writes over it" (before: `failed` was
  "offline").
- **30 service worker (app/sw-template.js), real, fixed.** A 200 text/html answer (a deploy caught half way, the site's gate) for a Maia
  or music file was kept and answered from then on, on that device for good. Now it is passed on and never kept, one an older worker
  kept is fetched again, and a failed copy (no room left) is caught instead of rejecting unhandled. Tests: `sw-versions.test.ts`, "the
  Maia box and the music": a page passed on and never kept, a kept page fetched again, a failed copy still answers (all three failed
  before).
- **31 `goHome` (App.tsx), real, fixed.** Pulled into a Weekly Cup game from Auto chess, the Colosseum or a watched game, Back to the
  event or Home landed back in it, and a watched game's socket stayed open. `goHome` now leaves all three (`endWatch` disposes the
  watch), and the cup's pull-in ends a watched game. No unit harness renders App.tsx, so the failing case is one focused check in
  `e2e/events.spec.ts`: the Weekly Cup test is now pulled in from Auto chess, and Back to the event must show the event. Run locally,
  desktop, without the fix: the address was `/` (Auto chess on screen); with it: passes on phone and desktop.
- **36 `DuelQueue.start` (app/duel.ts), stale on the app.** The server's answer with a game always names its ticket (matchmaker.ts
  `ask`), and the app already tells Cancel with it, so the game is never dropped silently. The dodge that follows is deliberate: the
  Dec 3 ranked audit's issue 2 counts a delivered code's no-show or Cancel as a dodge (`duel-room.test.ts`, "the queue's Cancel after
  the code was delivered"). What's left is the round trip in which Cancel crosses the paired answer; changing that is ranked's leave
  rules, not this job. Test added: `duel.test.ts`, "Cancel while the first ask is out, which comes back already paired" (passes on
  main: it pins the case).

### Player-visible changes
- A slow first load no longer shows a signed-in account as offline after Try again.
- Boss music and the Maia box recover by themselves after a deploy or gate hiccup instead of staying broken on that device.
- Back to the event and the side menu go where they say after a Weekly Cup game pulled you out of Auto chess, the Colosseum or a
  spectator view.

### Checks changed (old → new)
- `e2e/events.spec.ts` "a small Weekly Cup…": pulled in from home → pulled in from Auto chess (`/autochess`), plus `.ev-page` visible and
  no `.ac-root` after Back to the event. Not a guard test in `docs/rules/eric.md`.
- Added: `account-load.test.ts` (1), `sw-versions.test.ts` (3), `duel.test.ts` (1). None removed.

### Ran
`npm run typecheck`; `npx vitest run packages/app` (242 files, 3,469 tests, pass); `e2e/events.spec.ts` "a small Weekly Cup" on phone
and desktop (pass; desktop without the fix: fails). Local e2e needed a browser shim (the image's headless shell is 1243, the repo's
Playwright wants 1194): `PLAYWRIGHT_BROWSERS_PATH` pointing at a folder whose 1194 entry links to 1243.

Docs: `docs/areas/accounts.md` (29), `bosses.md` (30), `events.md` (31).
