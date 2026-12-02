# HunChess AntiCheat: one block for every PvP mode, with the silent pool (Opus, xhigh; `fairplay`; FULL lane) — QUEUED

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

Prove it: unit tests per adapter and outcome (pool entry, release with ratings restored, confirmation), the pool's matchmaking e2e,
the sim per mode, typecheck. Honest numbers first in the PR body (falsely pooled per 1,000, time to release). Full brief to be finalized
when the inputs land.
