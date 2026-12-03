# One rule for the move played when your time runs out: safe, never a top engine move

Eric, Dec 2: "a move that ... doesn't lose you the game, but it shouldn't be like a top engine move", the same in every mode.

**What changed.** One picker, `timeoutMove` (packages/chess/src/timeout-move.ts; `TIMEOUT_MOVE` in settings.ts: skipTop 3, lossCap 10,
materialPawns 1, level 0.5), now plays: Dash's flag (was one of the judge's top 4), 50 v 50's pick made for a miss and the team's move
when nobody picked (was one of the top 5), any other turn nobody picked (a raid, a final's mover, a boss battle, Classic: was the
engine's best) and Squads' missed moves, picks and votes (was any legal move). Safe means the exchange check finds nothing left to be
taken and no mate in one. Of the safe moves below the judge's top 3: one at random within 10 points of the best; else the least-bad
one that keeps the game about level (a hung piece may be left, a needed recapture is made); else the weakest top move that does.
Squads (no engine at that moment): any safe move. Each site keeps its own seeded draw. A timed-out turn never gets a Last Stand.

**Player-visible.** The move played when your time runs out, everywhere. Dash's dock line: "Out of time: a safe move was played for
you" (was "a random move"). Squads' reveal: "Nobody picked: a safe move, Nf3" (was "a random move"). Handbook, 50 v 50: "Not picking
counts as a miss, and a miss scores the same as your team's worst pick." and "If nobody on your team picks in time, a move is played
for the team. It won't give a piece away, but it's weaker than the best moves, so it always pays to pick." Squads: "If you don't move
in time, a move is played for you. It won't give a piece away, but it's usually a weak move, so it always pays to play your own."

**Numbers** (reports/timeout-move.md). 1,547 positions: mean loss 3.5 points, a piece left 0% (old flag 7.8%, any legal move 29.9%),
the game spoiled 0% (1150 player 4.4%), the engine's best 12% (old flag 25%), a top-3 move 28% (old flag 77%). Dash, 10 battles each:
always timing out 0 / 0 / 10 in 43.4 moves, playing 0 / 1 / 8 (0.06) in 48.7.

**Changed checks (old → new).** Guards of Eric's AFK rule (docs/rules/eric.md, updated with his Dec 2 words):
- core crowd-afk.test.ts "is on in 50 v 50": `CROWD_MISSES` {defaultFromTop 5, allowed 3} → {allowed 3}.
- chess crowd.test.ts "50 v 50's misses (CrowdMisses, Eric, Nov 4)": the pick made for you in the top 5 → in `timeoutChoices`.
Others: crowd.test.ts "nobody on the team picked": one of the top 5, not always the best → the timeout move, never the best.
dash.test.ts: numbers lose `flagTop` 4; "the flag's move" top 4 → the timeout move (never the top 3 while a safe one is below);
the battle check adds "the round's timeout move". server dash-lobby.test.ts: the flag in the host's top 4 → in `timeoutChoices`.
crowd-rework.test.ts, squads-final.test.ts: names only. New: timeout-move.test.ts (9 checks: the rule, 50 v 50, a raid, Dash),
squads-match.test.ts "a missed move is the timeout move". The two runner checks fail on main's code.

**Lane.** Targeted plus the boss kit (Dash); the runner is a shared foundation, so the whole e2e suite runs. Unit tests: all pass.
Incidental: the internal handbook's regeneration picks up Hollow's crate item renamed on main (Bulb → Smog).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRteWChSDamTTL6LdKq
