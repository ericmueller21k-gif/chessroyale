# A battle whose files won't load is never lost

**What was wrong.** `install.spec.ts:61` failed once on #1719. An older browser (CI's, and Safari) keeps a failed file until the page loads again, and that led to four bugs:
- Try again loaded the page again onto home, and the battle the player had asked for was gone.
- When solo's own code failed, every PLAY said "Couldn't load the game" until a reload by hand.
- A Battle Tower floor stayed on a black screen with nothing to tap (any browser).
- A dungeon maze fight left the player on home with the fight still marked as on (any browser). Their next battle counted as that fight, so losing it cost the maze's extra life.

**Player-visible changes**
- Try again, or a second PLAY, opens the battle you asked for. The Bot level isn't asked again.
- A floor that won't load takes you down to the tower's lobby, which says so. The same floor waits, and no life is spent. If the next Start has to load the page again (an older browser), the player goes into that floor with no other tap.
- A maze fight that won't load puts you back in the maze with your move back and nothing lost, and the maze says so. Meeting the minion again loads the page again if the file still fails, and the fight opens.
- A battle you started from the town starts again too, but leaving it goes home. A fight during a 1 v 1 search isn't kept.
- A new account's first tutorial never opens over a battle on its way back. It opens once the battle is left. (The loading screen already kept it away; the battle now holds it too.)

**Changed checks (old → new)**
- `e2e/install.spec.ts`, "the match's screens that won't load say so…": the match's code is in, within the default wait → the battle's board shows, within 40 s, and the Bot level box isn't open. It ran once → it runs twice, with the file fetched again and with the page loaded again.
- New: `install.spec.ts`, solo's code won't load. `dungeon-save.spec.ts`, a maze fight that won't load (a win and a loss after it, and the pair's fight failing twice). `battle-tower-shared.spec.ts`, a floor that won't load. `tutorial-kit.spec.ts`, a battle that comes back for a new account. `stale.test.ts`, 2 checks.
- `packages/app/test/dungeon-santa-fight.test.ts`, the fallback to a fight on the device: the line reads `} else await startSolo(…)` → `} else got = await startSolo(…)`, and any answer but "on" goes back to the maze with nothing lost.
- None of these files is named in `docs/rules/eric.md`.

**Proof** (phone, the file refused)
- Each new load check fails without its fix and passes with it.
- The tutorial check passes without the new hold too, because `loading` covers it today. With `loading` taken out it fails 3 of 3 without the hold and passes 3 of 3 with it.
- CI's first full run found the tower's second Start leaving the player in the lobby on its older browser. Fixed. On that browser (Chromium 141) every new check and the other load checks pass 5 times in a row (65 of 65).
- The nearby maze, tower, Resume and load tests pass, and so does the typecheck.
- A party's floor was tried by hand with its files refused: it says so, and Try again goes into the battle.
- The maze's line keeps its box's size at 360 px and on a computer. Pictures: branch `stills/install-try-again`.

**Lane:** targeted.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsBTUxJ7Smdi7VUfAx
