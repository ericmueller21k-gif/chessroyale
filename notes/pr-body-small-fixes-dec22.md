
Lane: targeted. No new screen and no new text.

### What players see

- **A screen whose CSS file alone fails** used to open without its look until a reload. The file is now asked for once more at once. If
  it still fails, the player gets what a failed code file gives: "This screen didn't load. Check your connection and try again." with
  Try again, and the page reloads only by the rules at the top of `stale.ts`. This covers every screen loaded through `lazyGroup`.
- **A minion's fight resumed from home's card** used to send its result home, and the maze then started the fight again. Its result now
  goes back to the maze: a win beats the minion, a loss costs a life. #1658 settled this for the pair's two boards only.

### Not changed, for the director

- The town's and the Colosseum's pages load without that notice, so they still open unstyled if their CSS fails (the town was out of scope).
- Forfeit on home's card tells the maze nothing: the maze starts that fight again, with no life lost, as before (read in the code, not run).

### Unit tests: the slowest check, before → after (ms)

| | alone | in CI's unit run |
|---|---|---|
| `arrival` "signed out, signed out everywhere…" | 826 → 139 | 880 → 153 |
| `recluse-room` "leans in so his reach is short…" | 5007 (timed out) → 7 | 1168 → 5 |
| `stand-on-page` "marks every boss's drawing…" | 3823 → 375 | 4969 → 747 |
| `stand-on-page` "marks every drawing under characters/…" | 2978 → 1021 | 4858 → 1487 |

The time went on making the tables ten times, loading the town's drawing inside a check, and drawing every boss in one check.

### Checks changed (old → new)

- `arrival`: ten databases with one account each → one database with ten accounts. The same ten cases and expectations.
- `recluse-room`: modules imported inside three checks → at the top of the file.
- `stand-on-page`: one check over 87 drawings, 16 of them repeats → one check for each of the 71 drawings. The second check reads a drawing's marks before it draws it.
- `crowd.spec` "Crowd 50 v 50: plays your team's turns…": its two loops of sizes drew every size at the phone's 3 real pixels to one, so 2000 × 1100 was a page of 6000 × 3300 → 1280 × 800 and 2000 × 1100 are drawn at 1, the phone's sizes still at 3. The same sizes and the same checks. (A click there never came back once in CI. The hang didn't happen here in 100 rounds at either ratio, so its cause isn't proved.)
- New: `install.spec` "a screen whose styles alone won't load", `dungeon-save.spec` "a minion's fight left for home and resumed". Both fail on main at 552d586865 and pass here.

No limit raised and no case dropped. CI's unit set passes locally before main was merged in (8,559 checks); the chess tests and the full e2e are left to CI.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRshzmtXVbFp1DSVm7i
