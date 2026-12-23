# The tutorials' shared kit: narrator, light, clock, checklist and progress (admins only)

**Lane: full** (stored data: a new D1 table): `full-e2e` label, and an independent review.

**What players see:** nothing yet. `TUTORIAL.live` is false, so only admins and test servers have the tutorials.

**What admins see:** `/?tutorial=<part>` opens a part. "Tutorial 2/5" on home's card and the Tutorials row at the bottom of Settings open the checklist. The five parts are placeholders here, and each comes in its own PR.

**What changed**
- The kit, `packages/app/src/tutorial/`: the step runner, the narrator and his hum, the light, one skip, the opening beam, the end card, the checklist.
- A tutorial's own clock: its screens read it as `Date.now()`. Code that needs real time now reads `deviceNow()` (events, friends, quests, the town's connection, a match's connection). The two are equal outside a tutorial, and no tutorial opens while a match's connection is open.
- `SoloMatch` takes an optional scripted battle (`solo-demo.ts`), off for every other match.
- Server: a `tutorials` table (one row a part), `/api/tutorial/start` and `/finish`, the finished parts in the account's answer, the download and the deletion. A finish sooner than 20 s after its start isn't counted.
- The walkthrough's light moved to `components/SpotLight.tsx`, shared with the kit.
- The Privacy page has a sentence on tutorials that shows only once they're live.

**Also changes 1 v 1, for players on a computer (`docs/decisions/2026-12-23-versus-menu-asks.md`, revising a choice of Oct 16):** the side menu on the versus screen left the game with no question, and the opponent played on alone. It now asks "Leave the match?", as on the board. It made `ranked-1v1.spec.ts` flaky in this PR's run; the first new test fails without the fix. The second goes through every entry of the menu, the browser's Back, and the question left open into the vote and play.

**Changed checks.** None removed. `ranked-1v1.spec.ts` guards rules in `docs/rules/eric.md`: two tests are added to it, and no check in it is changed.
- `front-door.spec.ts`, an admin's Settings in order: "…HELP, EMAIL, TESTING" → "…HELP, EMAIL, TUTORIALS, TESTING". A player's list is unchanged.
- `squads-mercenary.spec.ts`, "who each squad plays…": same checks, but the page stops listening to the server once the test has set its scene. A message could put the real clocks back over "SD" (3 of 8 failed under load before, 0 of 8 after). Not this PR's doing, but it failed its CI run.

Added to existing files: `account-data.test.ts` covers the new table in the download and the deletion, and `me-answers.txt` has `"tutorials": []` in its four answers. New: `tutorial-kit`, `tutorial-progress` and `solo-demo` (app), `tutorial` (server), `e2e/tutorial-kit`, `tutorial-box`, `tutorial-box-boss`.

**Tests, with main merged at f1c3ac552**
- App suite 4,603 passed, 4 skipped, before the last test was added; its file passes. Typecheck clean.
- Server suite 3,119 of 3,120: `ci-select` failed because `solo-demo.ts` was missing from `e2e/areas.json`'s list that runs every spec. It's added, and that file now passes (56).
- e2e: the kit, box and languages specs 34 passed, the walkthrough 25 passed.
- The three tests asked for in review (two on progress, one that players who aren't admins get no tutorials) each fail with the bug put back.
- The box rule also passed on the five real parts merged together in scratch (14).
- Not run here: the whole e2e suite, and the `@perf` specs.

**Every key size:** `stills/tutorial-kit`, `checklist-sizes-light.png` and `checklist-sizes-dark.png`: home's card, Settings' bottom and the list, plus 1536 x 730. The account in them is made up. The question over the versus screen: `versus-ask-900x700.png` and `versus-ask-1536x730.png`.

**Left for `claude/tutorial-kit-2`:** lit boxes kept inside the screen, then new accounts taken in by themselves. The checklist's lines are in English, French and Russian only (those two languages' tests need every key, and nobody has checked my translations); the rest wait for Eric's read of the English.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsMkcSDU1yceabb2Kz
