Back into a match: its own page from the first frame (layout findings 127 to 129)

**What changed for players**
- Coming back into a game (a reload, or the app opened again) shows the game's own page from the app's first frame: the empty board, the
  boss bar, the lists and the panels where they stood, with "Connecting…". The queue never shows, and the board doesn't move when the
  match arrives. This covers 50 v 50, raids, Squads, 1 v 1, auto chess and the Battle Tower's floors, which all had some form of it.
- PLAY or creating a lobby, answered by something that isn't ours (a bare 500), says "Can't reach HunChess right now. Check your
  connection, then try again." It was the browser's "Unexpected token…". No new text: the line was already in the app.

**How**
- `match-wait.tsx`: as the page goes away, the device notes where the board and panels stood; on the way back it draws those boxes.
- Squads waits until every match that has begun has arrived. Its strip of small boards grew as they came and pushed the board 47 px.
- `postFor` (account.ts) is the shared call for `/api/play` and creating a lobby.

**Calls made** (`docs/decisions/2026-12-24-back-into-a-match.md`)
- The board waits empty, since the position may be old. In a window of another size the logo shows instead.
- After 2 minutes away (`LEAVING.awayMs`) it's as before. Auto chess shows its start page, with Back, after 4 s without an answer.
- Unchanged: index.html's logo shows for about 0.2 s before the app's code, and a solo Boss Battle reloads to home's Resume card.

**Proof**
- New `e2e/back-into-match.spec.ts` reads every painted frame: 50 v 50 (answers 0, 0.5 and 2.5 s late, and from home), Squads (0 and
  2.5 s) and the bare 500. Phone and desktop: 5 of 5 pass here, 5 of 5 fail on main's build.
- Raid, 1 v 1, auto chess and the tower: filmed on both, the board in the same box before and after.
- Every key size, light and dark, 50 v 50 and raid: same box in all 32 cells. Sheets on `stills/layout-fixes-18`.
- Typecheck, the app's unit tests, and the existing reload tests of lobbies, matchmaking, 1 v 1 and auto chess (phone) pass.

**Changed checks (old → new):** none. One spec added, placed in `e2e/areas.json` with `match-wait.tsx`.

**Lane:** targeted. The impact map hints full because `account.ts` is touched, only to add `postFor`; sign-in isn't changed.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvUncX2MrXkdj2Ninx
