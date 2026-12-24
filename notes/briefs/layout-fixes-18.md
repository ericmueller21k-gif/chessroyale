# Brief: layout fixes 18 (findings 127, 128, 129)

Read first: `rules-common.md`, `wave2-common.md` here; the layout watch's entries 127-129 in its AUDIT.md on `claude/layout-audit` and the picture `layout/found/2026-12-24-back-into-match-flash.png` there; `docs/areas/match.md` and `matchmaking.md`; `.claude/LESSONS.md`.
Branch: `claude/layout-fixes-18`, from main.

**Eric's rules here:** nothing random flashes between screens; the page keeps its layout and its columns; a page that waits says so in place.

1. **127:** reload in the middle of a 50 v 50 or raid that came from the queue: the queue's page ("1 / 100, Finding players") shows for 0.25 to 1 s before the match. A player going back into a match must never see the queue. Show the match's own page (128) from the first frame, with "Connecting…" where the match already says such things.
2. **128:** then, on a computer, a page with only the players' list and no board or boss for 0.5 to 1.4 s; on phones the board is missing for 0.5 to 1.8 s, and a raid's list starts as one row. Also when the app is opened again from home. From the first frame: the board in its place and size (empty or its last known position, whichever the code already has), the boss's dock at its size, the list at its full height. Nothing may move when the match arrives. If a match that's over answers, go where it goes today.
   The same for the other modes that come back into a game (1 v 1, Squads, auto chess, a tower or boss battle): check each, fix the ones that do it.
3. **129:** when a call like `/api/play` fails with an answer that isn't JSON, home shows the browser's own error ("Unexpected token…"). Show the line the app already uses for "we couldn't reach the server", at the shared place calls are made, so it covers every call.

Simple beats flashy: least code, reuse what waits already (`RoomWait` from #1775, the queue's own hold). Fast phone and slow server both (answers 0, 0.5 and 2.5 s late).

**In flight:** #1779 (net.ts `totalPlayers`, App.tsx "Play again"), #1776 (Town.tsx, speech), #1778 (Squads party card, 1 v 1), #1762 sign-up (App.tsx, account.ts). Keep your changes small in those files and say where they touch.

**Proof:** an e2e for the reload in a 50 v 50 and one solo-reachable mode: every painted frame from the reload on shows the match's page and never the queue's, and the board's box is the same before and after the match arrives; it fails on main. The key-size sheet of the waiting page. English and code rules per rules-common.
Report the full sha and the PR text to me; don't open the PR. The layout watch checks it before it merges.
