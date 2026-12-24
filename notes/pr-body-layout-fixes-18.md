Back into a match: its own page from the first frame (layout findings 127 to 129, 136)

**What changed for players**
- Coming back into a game (a reload, or the app opened again) shows its own page from the app's first frame: the empty board, the panels
  and the side menu where they stood, with "Connecting…". The queue never shows and nothing moves when the match arrives. 50 v 50, raids,
  Squads, 1 v 1, auto chess and the Battle Tower's floors.
- A 1 v 1 being played, the app opened at its front page: back into the game, as a 50 v 50 and Squads do. Over or resigned: plain home.
- Nothing heard for 4 seconds: a card on the board says "Can't reach HunChess right now. Check your connection, then try again." with Home.
  Nothing is resigned, and opening the app again comes back. Auto chess keeps its own Back, also after 4 s.
- PLAY or creating a lobby, answered by something that isn't ours (a bare 500), says the same line, not "Unexpected token…".
- A 50 v 50 miss on a computer (1100 px and wider) says "Missed: a safe pick (1 of 3)", as small phones do. The long line ran under the
  chat at each of the five widths measured. No new words anywhere.

**How**
- `match-wait.tsx`: as the page goes away, the device notes where the board and panels stood; on the way back it draws those boxes.
- Squads waits for every match so far (its strip of small boards pushed the board 47 px). A game once on screen never waits again.
- A 1 v 1's code is kept on the device while it's on (`duel.ts` `keptDuel`). No server change. Of several games kept, the newest.

**Calls made** (`docs/decisions/2026-12-24-back-into-a-match.md`)
- The board waits empty. Another window size or theme: the logo, with the way home. Resigned (from the tap on), or away 2 minutes: home.

**Proof**
- New `e2e/back-into-match.spec.ts`: every painted frame in 50 v 50 and Squads with late answers, and the bare 500 (these fail on main's
  build); no answer and the way home; resigned and reloaded before the answer (50 v 50, raid, Squads, 1 v 1); ended; Black's way back.
- Every key size, light and dark: sheets on `stills/layout-fixes-18`. Typecheck and the app and core unit tests pass, and
  every Squads, 1 v 1, lobby, matchmaking and online Auto Chess spec pass locally, with the raid's main ones.

**Changed checks (old → new):** `ranked-1v1-browse.spec.ts`, the app opened at `/` in the middle of a 1 v 1: home with PLAY → back in the game
(finding 136), still with no search bar. `boss-result.spec.ts`: the first look at each page waits 5 s → 20 s (its own
commit). Added: the new spec, a miss's words on one line on a computer (`crowd.spec.ts`), the seat kept by White and Black (`duel.test.ts`).

**Lane:** targeted (the director's call). `account.ts` only gains `postFor`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvUncX2MrXkdj2Ninx
