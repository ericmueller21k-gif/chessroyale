# Coming back to a match, and playing on

Findings 1, 2, 3, 4, 8 and 9 of the Dec 21 play-through, and from 13 the clock at "0 s" and "Play on or start over?". Reasons: `docs/decisions/2026-12-21-coming-back.md`.

**What a player sees**
- Back in a match after a reload: your pick is still on the board, who has moved is right, and the breakdown has your earlier moves.
- "Reconnecting…" in the 50 v 50, Squads, the raid and the queue, in a line that's already there. It tries at once when the phone is back online. A pick, vote or Squads choice made as the connection dropped goes again, a party's changed pick too. It shows over a power-up's lines.
- Play again in a public 50 v 50 queues again (from a party, back to the party).
- The cut screens and the votes during the game count who's really left: "21 v 15 next".
- On your turn "Your move.", and after the third miss "Your move. Miss this one and you're out."
- The votes during the game close once everyone who can vote has, solo too; someone whose connection dropped is waited for. A turn of bots alone shows 5 seconds, not "0 s".

**How**
- `round.back` and `myMoves` are optional additions to the protocol: an app from before them still works. Only your own pick and moves are sent to you.
- `packages/app/src/link.ts` is the 1 v 1's reconnect and heartbeat, now shared; `server/src/heartbeat.ts` answers its pings without waking the object. Waits differ by chance (half to all of each step), 8 s at most. A try that opens but is never welcomed is given up after 10 s, and the waits grow until a welcome. Squads and the 1 v 1 stop once the server refuses them.
- The lobby stores your judged moves under a key of their own (`moves`).

**Lane:** full (`full-e2e`). Independent review of `52f87a15`: merge, with five small findings, all fixed here, each with a check that fails without its fix.

**Checks changed (old → new)**
- `crowd-play.spec.ts`, the votes during the game: "34 v 34" and "4 v 4" → the sides really in.
- `desktop-board.spec.ts`, "a computer's 50 v 50" (not the column rule's guard): `Waiting…` → `Your move.` (and #1620's "is choosing")
- `server/test/crowd-midgame.test.ts`, "a cut player's vote isn't counted": counts votes cast, as the vote now closes on the last one; `withExtraTime` no longer waits out the vote.
- `app/test/squads-view.test.ts`: the socket is read from `link` (setup only).

**Checks added:** one or more per fix, in `crowd-midgame.test.ts`, `lobby-do-stale-core.test.ts`, `crowd-midgame-net.test.ts`, `results-rows.test.ts`, `squads-view.test.ts`, `duel.test.ts`, and e2e `matchmaking`, `crowd`, `crowd-play`, `friends` (Play again from a party). No guard test is changed.

**Checked:** typecheck. All unit tests of core, chess, app and server with #1620's first version merged in: 10,258 passed, one failed (`refunds.test.ts`, fixed on main by #1622). After the last merges, the app's tests and the server's lobby, crowd, dungeon, Santa and refunds tests: 4,654 passed. In a browser: the e2e tests changed here and #1620's on the same screens; a real drop and reconnect in the queue, Squads, the raid and the cut screen at all eight key sizes.

**Built on #1620** (`ba1e8e47`, merged in here): both sides are kept in `Play.tsx`, `Queue.tsx` and `Crowd.tsx`, so its changes show in this diff until it merges.

**Stills:** eleven key-size sheets, branch `stills/play-fixes-connection`, commit `0aceb4b26241217f25a15556adc7e9987a8a59fd`. All but `queue`, `out` and `outdown` were taken before #1620 was merged in.
