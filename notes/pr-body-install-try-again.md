# Try again keeps the battle you asked for

**What was wrong.** `install.spec.ts:61` failed once on #1719 and passed on the retry. When the match's file fails to load, an older browser (CI's, and Safari) can't fetch it again, so Try again loads the whole page again. The player landed on home with nothing picked, and the battle they had asked for was gone. The test only checked that the match's code turned up, which home fetches about 2 seconds later by itself, and it stopped waiting too soon.

**What changed**
- A solo battle whose screens aren't in yet is kept through that reload and starts by itself on the new page (`stale.ts` `setStart`, `App.tsx` `startSolo`). Chess Town and the Boss Battle screen already come back this way.
- When the page reloads is unchanged.
- Not kept: a fight during a 1 v 1 search and a dungeon minion's fight. They belong to the search and the maze.

**Player-visible changes**
- After "This screen didn't load", Try again opens the battle you asked for, at the same Bot level or against the same boss setting. The Bot level isn't asked again.
- The same goes for a page that reloads for a new version while your battle is loading.
- A battle you started from the town starts again too, but leaving it then goes home, not back to the town.

**Changed checks (old → new)**
- `e2e/install.spec.ts`, "the match's screens that won't load say so…": the match's code is in, within the default wait → the battle's board shows, within 40 s, and the Bot level box isn't open.
- The same test: ran once, whichever way the browser took → runs twice, once with the file fetched again and once with the page loaded again, in every browser.
- `packages/app/test/stale.test.ts`: 2 new checks (a start comes back before the screen's place; a start alone never makes the page reload).
- Neither file is named in `docs/rules/eric.md`.

**Proof** (phone, the page's reload forced, the match's file 8 s late)
- Old check on the new app: fails with CI's error at the same line. New check on the old app: fails, on home with PLAY greyed. New check on the new app: passes each time.
- A boss battle caught the same way comes back with the same settings.
- install.spec's other load checks and xp.spec's reload and Resume checks pass, and so does the typecheck.

**Lane:** targeted. No stills: no screen's look changes.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsBTUxJ7Smdi7VUfAx
