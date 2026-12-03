# One rule for the move played when your time runs out: safe, never a top engine move

Eric, Dec 2: "a move that ... doesn't lose you the game, but it shouldn't be like a top engine move", the same in every mode, and
"it's better to just do nothing and let your time go to 0" is the bug.

**What changed.** One picker, `timeoutMove` (packages/chess/src/timeout-move.ts; `TIMEOUT_MOVE` in settings.ts: skipTop 3, minLoss 6,
lossCap 15, materialPawns 1, level 0.5, keepMargin 10, maxDrop 30), now plays: Dash's flag (was one of the judge's top 4), 50 v 50's
pick made for a miss and the team's move when nobody picked (was one of the top 5), any other turn nobody picked (a raid, a final's
mover, a boss battle, Classic: was the engine's best) and Squads' missed moves, picks and votes (was any legal move). Safe means the
exchange check finds nothing left to be taken and no mate in one. A move keeps the game when it's safe, stays within 10 points of the
best or of level (whichever is lower), and drops at most 30 under the best unless the best takes material it passes up. Of the moves
below the judge's top 3 that keep the game: one at random losing 6 to 15 points; else the kept one nearest that band; else the
weakest top move that keeps the game. Squads (no engine at that moment): the recapture on the other side's last square if one nets a
pawn or more, else any safe move. Each site keeps its own seeded draw. A timed-out turn never gets a Last Stand.

**Player-visible.** The move played when your time runs out, everywhere. Dash's dock line: "Out of time: a safe move was played for
you" (was "a random move"). Squads' reveal: "Nobody picked: a safe move, Nf3" (was "a random move"). Handbook, 50 v 50: "Not picking
counts as a miss, and a miss scores the same as your team's worst pick." and "If nobody on your team picks in time, a move is played
for the team. It won't give a piece away, but it's weaker than the best moves, so it always pays to pick." Squads: "If you don't move
in time, a move is played for you. It won't give a piece away, but it's usually a weak move, so it always pays to play your own."

**Numbers** (reports/timeout-move.md, 1,547 positions). The timeout move: mean loss 3.3 points, 6 or more 20.4% of the time (a 900
player's own move 19.7%, 1150's 17.4%), a piece left 0% (old flag 7.8%, any legal move 29.9%), the game spoiled 0% (1150 player 4.4%),
a win thrown 0.2%, the engine's best 12.7% (old flag 25%), a top-3 move 29% (old flag 77%). Squads: 8.8 points against 21.0 for any
legal move, never a piece left (30% before). **The mean stays under a 900 player's (6.1)**: the judge scores only its top 8, which
rarely hold a move losing 6 or more, and a player's mean is carried by blunders the timeout move never makes. Reaching past the top 8
by the exchange check alone spoils 13% of games. The closest fix is the judge also scoring a few safe moves outside its top 8 on a
turn nobody picked (sim: mean 4.3, 6+ in 30%, nothing spoiled): a protocol change, the director's call.

## Review fixes (Dec 3, the review on `review/timeout-move`)

- **Must 1, Chess960 crash: fixed.** `allowsMateInOne` (squads/board.ts) makes a 960 move by our own rules and asks chess.js about
  the position after it without the castling field (`plainFen`, now exported from rules.ts). A freestyle 50 v 50 nobody picks in now
  plays the timeout move; it threw `Invalid FEN` before.
- **Must 2, doing nothing must not pay: the floor is in, the mean target isn't reachable from the top 8.** Step 1 draws from the
  moves below the top 3 that keep the game and lose 6 to 15 points (`minLoss`, `lossCap` 15); none, the kept one nearest the band
  (the costliest under it, else the least-bad over it). Step 1 checks keeping the game too, with its own margin (`keepMargin` 10:
  the cap's 15 spoiled 0.4%). Result: mean 3.0 → 3.3, 6+ 16.7% → 20.4%, spoils 0%. A floor of 8 or a cap of 20 moves the mean by
  0.1 at most. The Dash battle evidence is replaced: one bot of 1150 in Boss alone against Dash at 1150, 30 battles each, scrambled
  moves all timed out (0 / 1 / 29) against all played (0 / 0 / 30). Dash wins nearly all of them either way, so the PR no longer
  claims a battle result. The old raid rows (`raid-tmoveFlag`, `raid-tmovePlay`) are gone.
- **Should 3, Squads recapture: done** (the rule, not the softer line). Without numbers, a capture on the other side's last square
  that nets a pawn or more is played when one is safe (the board's `moves`; none right after an opening). The Ruy exchange now gives
  only bxc6 or dxc6. Squads' spoils 9.7% → 8.3%. The Handbook and reveal lines stay.
- **Should 4, a won game dropped to level: done as suggested.** `maxDrop` 30 under the best, lifted only when the best takes
  material (`exchangeNet` ≥ a pawn). The probe (best 0.95, the rest 0.45) now plays the weakest top move. The sim's new column
  "Throws a win" (0.75+ to under 0.5): 0.8% → 0.2%.
- **Nit 5, stale words: fixed** in Dash.tsx, boss-beats.ts, dash-lines.ts, dash.ts, plus SquadsMatch.tsx and squads-lobby.ts comments.
- **Nit 6, the lobby's no-judge fallback: fixed.** One move scored alone counts as no numbers, so it's the exchange check's pick, not
  `legal[0]`. (Treating every all-equal list as none would also catch a won position whose top 8 all read 1.0 and play any safe
  move there, so it's only the one-move case.)
- **Nit 7, King callers: fixed.** A turn where someone called the God King, who didn't come, still plays the timeout move (no
  engine's best for a call that fell short), but it's no boss's flag: no "Out of time" jab.
- **Nit 8: fixed.** dash-lobby.test.ts checks the job's `allowed`.

**Checks changed (old → new).**
- timeout-move.test.ts: the settings check gains minLoss 6, lossCap 10 → 15, keepMargin 10, maxDrop 30; "never one of the judge's top
  skipTop moves" now checks the 6-to-15 band (moves under 6 and over 15 never while it has one; a band move must keep the game);
  "never hangs a piece" puts the hanging moves in the band; "nothing safe close enough" → "nothing in the band": the costliest under
  the floor, a hung queen passed up, a won game kept within 30 or the weakest top move; Dash's flag list spaced into the band;
  `exclude` passed as `{ exclude }`. New: one move scored alone counts as none; the recapture without numbers; Chess960's mate check
  (a 960 back rank, a freestyle start position with and without numbers); the runner's freestyle 50 v 50 nobody picks.
- dash.test.ts: the flag's ranked list spaced into the band (losses 0, 1, 2, 6, 9, 12). New: a King call that fell short plays the
  timeout move with no flag.
- squads-match.test.ts, new: a missed move takes back on f3 after 4...Bxf3.
- server dash-lobby.test.ts: `timeoutChoices(fen, null, …)` → `timeoutChoices(fen, allowed, …)`.
- Each new check fails with its fix reverted (checked one by one).

**Changed checks from the first round (old → new).** Guards of Eric's AFK rule (docs/rules/eric.md, updated with his Dec 2 words):
- core crowd-afk.test.ts "is on in 50 v 50": `CROWD_MISSES` {defaultFromTop 5, allowed 3} → {allowed 3}.
- chess crowd.test.ts "50 v 50's misses (CrowdMisses, Eric, Nov 4)": the pick made for you in the top 5 → in `timeoutChoices`.
Others: crowd.test.ts "nobody on the team picked": one of the top 5, not always the best → the timeout move, never the best.
dash.test.ts: numbers lose `flagTop` 4; "the flag's move" top 4 → the timeout move; the battle check adds "the round's timeout move".
server dash-lobby.test.ts: the flag in the host's top 4 → in `timeoutChoices`. crowd-rework.test.ts, squads-final.test.ts: names only.

**Lane.** Targeted plus the boss kit (Dash); the runner is a shared foundation, so the whole e2e suite runs. Typecheck passes; the
touched unit tests, every Squads test, the boss kit and the Handbook tests pass (398 + 87). Incidental: the internal handbook's
regeneration picks up Hollow's crate item renamed on main (Bulb → Smog).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuECz21dU8z2FmsYY7
