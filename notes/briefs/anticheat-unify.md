# HunChess AntiCheat: one block for every PvP mode, with the silent pool (Opus, xhigh; `fairplay`; FULL lane) — STARTED Dec 2

Starts after #1127, the theory PR, the real-games job and Squads recording have merged. **Eric, Dec 2:** "make a HunChess AntiCheat
that's our own"; "consolidate all the anti cheating into a singular block that runs against all games (maybe not PvE mode if it's
expensive to run, we should prioritize ranked obviously)"; and the outcome he named as the main one: "putting them in a silent cheater
only pool until more games are played to confirm or auto release".

**The design (the director's, agreed with Eric Dec 2):**
1. **Collect:** each mode has a small adapter that turns its human moves/picks into one standard move record (player, mode, position,
   move, think time, page switches, rating going in, skip flags: premove, boss power, engine token, power-up, theory; who scored it:
   devices agreeing / residents' program / engine server; crowd modes also carry the other humans' picks in the same position).
   Adapters: 1 v 1 (today's), 50 v 50 (rebuild `noteFair` onto it), Squads (the recording job's).
2. **Score:** one mode-agnostic scorer: Maia's chance at the player's level, the mixture with critical moments, theory skipped,
   timing against the player's own habits, the 2nd/3rd-choice check, the mistake level, Eric's hard-finds rate, and in crowd modes
   hard finds against the real humans in the same position. Devices score, the residents' host prices and deep-checks, the engine
   server only for disputes.
3. **Decide:** one record per player across modes, weighted by mode (ranked 1 v 1 full; ranked 50 v 50 and Squads by how much the
   pick shaped the game; casual PvP lighter, scored only for players at watch or pool or reported; PvE not scored, its results guard
   stays). Outcomes: **none → watch → silent pool → confirmed (a person reviews for a ban) or auto-released.**
   - **The silent pool (the main outcome):** matched only with other pooled players, or residents at their level when the pool is
     small; never told; their games deep-checked first. A lower bar than a ban review, because a mistaken pooling is cheap to undo.
   - **Auto-release** after **7 to 10 clean games** (Eric, Dec 2: "7-10 is fine. Honest players will get slaughtered by cheaters, then we
     move them back and reward them back their lost points, no harm done"; the exact number in that range from the real-games data), quietly back to the
     normal pool, **rating changes from pool games undone** on release; a pool game against a later-confirmed cheater feeds points-back.
   - **Locked in the pool (Eric, Dec 2):** "if a cheater is a cheater, I'm almost certain they will cheat harder to win vs other
     cheaters, not turn it off, so what we should really do is also observe those in the pool ... and if they continue to cheat, and reach
     the next threshold of near certainty, they are stuck there forever unless manually removed even if they turn it off." So: pool games
     keep being scored; past a near-certainty bar the player is **locked** in the pool (no auto-release, even after clean games); only a
     person can remove them. The case still goes to a person for a ban decision and the appeal stays open.
   - **Once locked, stop scoring the locked player's own moves** (Eric, Dec 2: "it's effectively a black hole for them at that point. No
     need to waste resources"). Their opponents' moves are still scored (an honest player pooled by mistake may be facing them).
   - Confirmation: the locked case is reviewed by a person for a ban (a ban is never automatic).
   - **Terms:** say plainly that matchmaking may pair players we suspect of cheating with each other (no signals named).
4. One package (`packages/anticheat`, or the private repo if Eric has made it), one settings block, one case page showing every mode.
   The 50 v 50 suspicion score retires once the sim shows the new scorer at least as good.

**Settled by the pool sim (Dec 2, `reports/anticheat-pool.md` on `claude/anticheat-pool-sim`; read it first, and reuse
`packages/sim/scripts/fairplay-pool-sim.ts` rather than writing another):**
- Pool entry at today's review bars: honest pooled about 19 per 1,000 in 21 days (3.5 under 20 games, 39 at 70+), released after a
  median 10 pool games (3 days), rating restored, never ending lower than with no pool. Prepared players were the edge case before
  theory was skipped (758 per 1,000), 5.7 with it: theory skipping (#1131) is on main, so read it in.
- **Lock bar: 2× today's review bar** (theory skipped: 0 of 18,000 honest locked, 92% of cheating users locked). 2.5× if a run shows
  honest players locked at 2×.
- **Release: 10 clean games**, each with **12+ counted moves**, read clean *together* (not a count of games; resigning early can't
  get out). **A second pooling within 90 days goes to a person** instead of auto-releasing. With that, gamers reach a person 63% of
  the time, 3% end free.
- Rating read at the time of pooling (the live rating made no difference).
- Expected pool: about 155 of 6,000 players (16 locked); pool games vs residents about 5.5%.
The real-games job (`claude/duel-detection-real-games`) will retune the review bars from real Lichess games; keep every bar and
number in one settings block so its result is a settings change.

**Order:** start now from main with the package, the record, the 1 v 1 and 50 v 50 adapters, the scorer moved in, the outcomes (watch,
pool, lock, release, a person's review) and the pool's matchmaking. Squads recording (#1129) merges soon: once it's on main, merge
main in and add the Squads adapter. Rank Protection (points back, pool games undone) is the next job: leave a clear hook (an event
per undone pool game and per confirmed cheater) and don't build its payouts here.

Prove it: unit tests per adapter and outcome (pool entry, release with ratings restored, the second pooling to a person, the lock,
locked players' moves no longer scored), the pool's matchmaking e2e, one pool sim rerun at the chosen settings on GitHub Actions
(batch.yml if on main, else a temporary push-triggered workflow on your branch, removed before you finish; never your box), typecheck.
Honest numbers first in the PR body (falsely pooled per 1,000, time to release, honest locked). Push at each real step; PR body to
`notes/pr-body.md`. Don't open PRs or wait on CI. Commits end with only `Claude-Session: <your session URL>`. American English.
Report in 5 lines.
