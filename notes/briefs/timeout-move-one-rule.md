# One rule for the move played when your time runs out: safe, never strong. Opus, xhigh (rules and scoring). About 2-3 h

Eric, Dec 2 evening: "when you're playing the cheetah ... you only have 5 seconds to make a move, when you don't make a move, it feels
like he plays ... really strong moves for you. ... I feel like it should be the same for everything. 50 versus 50 ... squads ... the
bosses ... I thought what we had decided was ... a move that ... doesn't lose you the game, but it shouldn't be like a top engine move.
... So then you end up in a position where it's better to just do nothing and let your time go to 0."

**Today (the director read the code):**
- Dash (`bosses/dash.ts` `outOfTime`, `flagMove`; `DASH.flagTop: 4`): a random one of the judge's top 4 moves. Often the best move.
- 50 v 50 misses (`runner.ts` `missesOn`, `CROWD_MISSES.defaultFromTop: 5`): your pick made for you is one of the top 5 (shown only to
  you, never in the tally; you score the team's lowest real pick; the 4th miss removes you). Nobody on the team picked: the team plays a
  random top-5 move.
- A raid or a final's mover when nobody picked: `scoring.ts` falls back to the engine's BEST move (`evaluation.bestMove`).
- Squads (`squads/match.ts`, `randomLegalMove`): any legal move at random (can hang a piece).
- Boss alone has no clock (Oct 21); 1 v 1 ranked is a chess clock (a flag is a loss: leave it).

**Build:** one shared picker in core (e.g. `timeoutMove(scored, settings)`) used by all of the above: a move that doesn't lose the game
and is never a top engine move. Proposed (decide the numbers by sim, put them in settings.ts as one `TIMEOUT_MOVE` block, and record the
call): skip the judge's top N (about 3) moves; from the rest, pick at random among those whose loss against the best is within a "safe"
band (no piece hung: use the existing material/exchange check, `materialSlips` or the opening allowance's check; and the judge's loss
under a cap); if nothing qualifies, the least-bad move outside the top N; if only top-N moves are safe, the worst of them. Seeded as each
site is today (hashPick / the match rng) so nothing drawn after it shifts. Keep each mode's other rules (50 v 50's lowest-score penalty
and AFK count, Squads' missed-action log, Dash's flag jab, the God King's "safe move" in the duel if it uses the same path).
Make sure doing nothing is never better than playing: in 50 v 50 the miss already scores the lowest real pick; for Dash and solo, a
timed-out move should be clearly worse than a typical player's move (show it with a sim: `npm run simulate`-style or the boss kit's
dash sim, one run at one setting; the Dash battle's win rate with "always time out" vs "play a real move").
Tests that fail without it (each site uses the picker; the picker never returns a top-N move when a safe one exists; never hangs a piece
when a safe move exists). Update the Handbook text where it explains a missed move (packages/app/src/handbook/content.ts, plain words:
docs/rules/writing.md), the area pages (bosses, match, squads), and a decision note with Eric's words.
Branch `claude/timeout-move` from main. Lane: targeted plus the boss kit (it touches Dash), and sims as above. Push at each real step;
`notes/pr-body.md` (player-visible; checks changed old → new; numbers); four-line report. Don't open a PR or wait on CI.
Commits end only with `Claude-Session: <your session URL>`. American English.
