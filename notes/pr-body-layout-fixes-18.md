Back into a match: its own page from the first frame (layout findings 127 to 129)

**What changed for players**
- Coming back into a game (a reload, or the app opened again) shows its own page from the app's first frame: the empty board, the panels
  and the side menu where they stood, with "Connecting…". The queue never shows and nothing moves when the match arrives. 50 v 50, raids,
  Squads, 1 v 1, auto chess and the Battle Tower's floors.
- No answer for 4 seconds: a card on the board says "Can't reach HunChess right now. Check your connection, then try again." with Home.
  Nothing is resigned, and opening the app again comes back. Auto chess keeps its own Back, also after 4 s.
- PLAY or creating a lobby, answered by something that isn't ours (a bare 500), says the same line, not "Unexpected token…".
- A 50 v 50 miss on a computer (1100 px and wider) says "Missed: a safe pick (1 of 3)", as small phones do. The long line ran under the
  chat at each of the five widths measured. No new words anywhere.

**How**
- `match-wait.tsx`: as the page goes away, the device notes where the board and panels stood; on the way back it draws those boxes.
- Squads waits until every match that has begun has arrived: its strip of small boards grew as they came and pushed the board 47 px.
- A tower reload builds the lobby's art under the waiting page, so later floors still load ahead with no card.

**Calls made** (`docs/decisions/2026-12-24-back-into-a-match.md`)
- The board waits empty. In a window of another size, or gone from light to dark, the logo shows (with the way home).
  Resigned, or away 2 minutes: home, as before.
- Unchanged: index.html's logo for about 0.2 s before the app's code, and a solo Boss Battle reloads to home's Resume card.

**Proof**
- New `e2e/back-into-match.spec.ts`: every painted frame in 50 v 50 and Squads with late answers, and the bare 500 (these fail on main's
  build); no answer, Home, then back in the match; resigned; the 1 v 1's menu at 1536 x 730; games that ended meanwhile.
- Every key size, light and dark: sheets on `stills/layout-fixes-18`. Typecheck, 5,582 app and core unit tests, and the reload tests of
  lobbies, matchmaking, 1 v 1, auto chess and the tower pass.

**Changed checks (old → new):** none. Added: that spec, and a miss's words on one line on a computer (`crowd.spec.ts`).

**Lane:** targeted (the director's call). `account.ts` only gains `postFor`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvUncX2MrXkdj2Ninx
