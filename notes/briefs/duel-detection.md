# Ranked 1 v 1: automatic cheat detection (Opus, xhigh, alone; the `fairplay` lane with `engine`; FULL lane; TOP PRIORITY)

**Eric, Dec 1:** "that's a huge fuck up because 1v1 is exactly where we need the biggest scrutiny." Today (`docs/areas/fairplay.md`,
"1 v 1"): ranked 1 v 1 has **no automatic detection**: no judged picks, so no signals and no part in the suspicion score; its games are
only deep-checked when someone reports them or a reviewer presses "Check the counted moves with the engine server" on a case
(`fairplay-duel.ts` `checkDuelGames`, `ranked_1v1_games.checked`). Read `CLAUDE.md` (the computing priorities: devices first, the server
when truly needed, never compromise the game), `.claude/agents/fairplay.md`, `.claude/agents/engine.md`, `docs/areas/fairplay.md` (all),
`docs/areas/ranked.md` (1 v 1), `docs/areas/engine.md`, and the crowd's detection (signals, `FAIRPLAY`, the suspicion score, Maia's
"near the engine's best" calibration in `fairplay-maia.ts`, `reports/fairplay.md`).

**The job: every ranked 1 v 1 game is checked automatically, and a cheating player is flagged for a person within a few games.**
1. **Score every ranked 1 v 1 game's moves** (after the book) the way the crowd's moves are judged: how close to the engine's best, against
   how real players at that rating play (the Maia calibration you already have). Where the work runs follows the computing priorities:
   devices where they can be trusted (never the player's own device for their own moves; the opponent's or another connected device,
   checked against each other), the engine server when devices are missing, disagree, or a game is suspicious; always within the
   engine server's daily budget (`takeBudget`), with a sampling order when it's short: reported games, then upsets (a win far above
   the player's rating), then new or fast-rising accounts, then the rest. Say exactly what's checked when the budget runs out.
2. **Signals and a 1 v 1 suspicion score:** accuracy against the player's own rating's expectation over their recent games (not one game),
   hard finds, results far beyond their rating, a rating rising faster than accuracy explains, and clock use if it's a real signal in 1 v 1
   (measure it on honest play first; never a signal you can't show separates). Feed the same flag/review pipeline: a flag puts the player
   in review (their rank held, as today), the case shows the 1 v 1 evidence, a person decides. Never an automatic ban.
3. **Tune it with a simulation** (the fair play lane's cheater sims): honest players at several ratings vs engine users at several rates
   (every move, some moves, only in bad positions, only in a few games); report false flags per 1,000 honest players and how many games
   until a cheater is flagged. Aim: honest false flags low (state the number), steady engine users flagged within about 5 to 10 games.
   Settings in `FAIRPLAY` (one place).
4. **Admin:** `/admin/fairplay` lists 1 v 1 flags with their signals; the case page shows each checked game.
5. **Players:** the privacy policy's fair-play entry covers it (the Handbook's privacy section, or `Legal.tsx` if the Handbook hasn't
   merged); say nothing about which signals or where checks run.

**Prove it:** unit tests (signals, score, sampling order, budget), the sim report (`reports/fairplay-duel.md`), the fair play e2e (a
cheating 1 v 1 account flagged and shown on the review page), typecheck. No fuzz beyond the sim.

**Lane: FULL** (fair play, stored data). The director adds `full-e2e`, an independent review, a delta re-review. Design calls in the
decision note `docs/decisions/2026-12-01-duel-detection.md` (under 300 words), the area pages updated.

**Finish:** push to `claude/duel-detection` at each real step; PR body to `notes/pr-body.md` on your branch (under 40 lines). Don't open
the PR or wait on CI. Commits end with only `Claude-Session: <your session URL>`, no model name. American English.
