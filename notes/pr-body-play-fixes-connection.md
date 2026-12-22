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
- `packages/app/src/link.ts` is the 1 v 1's reconnect and heartbeat, now shared; `server/src/heartbeat.ts` answers its pings without waking the object. Waits differ by chance (half to all of each step), 8 s at most. A try that opens but is never welcomed is given up after 10 s, and the waits grow until a welcome. Squads and the 1 v 1 stop once the server refuses them; Squads keeps the seat, so a reload can still return.
- An account read that fails is never taken for "signed out" (`accountOr503` in `api.ts`): the 50 v 50, Squads, parties, the 1 v 1 and its watch, Santa's prize and the Snowman's quest and wall answer 503. The app tries a room again; Santa's and the Snowman's cards say nothing untrue. When the database is overloaded it's the usual "busy", which the app asks again by itself. A status answer without `open` is "can't tell", for the 1 v 1 and parties too, never "it's over". A party's reconnect waits grow until a welcome as well, and are partly random.
- The 1 v 1 waits at most 2 s for its first 20 tries in a row (about 30 s), then up to 8 s (`DUEL_LINK.quickTries`): a server refusing everyone was asked 185 times in 5 minutes.
- Back in the same turn, the count of picks no longer starts over at 0: bots past their time count at once (`progress.ts`).
- A party's pick made while the connection was down goes again only if the server never showed it back. The lobby stores your judged moves under a key of their own (`moves`).

**Lane:** full (`full-e2e`). Two independent reviews: `52f87a15` (merge, five small findings) and `054193911` (fix first, three). All eight are fixed here, as are four small ones from a third read and the layout check, each with a check that fails without its fix.

**Checks changed (old → new)**
- `crowd-play.spec.ts`, the votes during the game: "34 v 34" and "4 v 4" → the sides really in.
- `desktop-board.spec.ts`, "a computer's 50 v 50" (not the column rule's guard): `Waiting…` → `Your move.` (and #1620's "is choosing")
- `server/test/crowd-midgame.test.ts`, "a cut player's vote isn't counted": counts votes cast, as the vote now closes on the last one; `withExtraTime` no longer waits out the vote.
- `e2e/matchmaking.spec.ts`, "opening the app from scratch" (this PR's own part): offline as soon as the phase is set → once the match's screen is drawn too, as its files load on their own.
- `app/test/squads-view.test.ts`: the socket is read from `link` (setup only).
- `app/test/duel.test.ts`, "a dropped socket": the first 6 tries at most 2 s apart → the first 18, then further apart. The shared link's test also covers Squads being refused coming back.

**Checks added:** one or more per fix, in `crowd-midgame.test.ts`, `lobby-do-stale-core.test.ts`, `crowd-midgame-net.test.ts`, `results-rows.test.ts`, `progress.test.ts`, `account-read-failed.test.ts`, `squads-view.test.ts`, `duel.test.ts`, and e2e `matchmaking`, `crowd`, `crowd-play`, `friends` (Play again from a party). No guard test is changed.

**Checked:** typecheck; all of the app's, server's and core's unit tests (8,072 passed), before main with #1620 was merged in last. In a browser: the e2e tests changed here, #1620's on the same screens with the column rule's guard, a dropped 1 v 1 socket, and the tower, Squads and 50 v 50 parties; the reopened app's test 6 times in a row with three at once; a real drop and reconnect in the queue, Squads, the raid and the cut screen at all eight key sizes.

**Stills:** eleven key-size sheets, branch `stills/play-fixes-connection`, commit `0aceb4b26241217f25a15556adc7e9987a8a59fd`. All but `queue`, `out` and `outdown` were taken before #1620 was merged in, which is on main now.
