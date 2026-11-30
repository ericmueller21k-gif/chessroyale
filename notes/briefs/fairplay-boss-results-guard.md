# Fair play: the boss and Battle Tower results guard, and the way out of the engine pool (branch `claude/fairplay-boss-guard`).
# Opus, xhigh, ALONE. Full lane (stored data and fair play: the `full-e2e` label, an independent review, delta re-reviews). Agent: `fairplay`.

xhigh: fair play and D1 (a migration); a slip flags honest players or loses evidence.

Eric's design (Nov 29, his words in STATUS: "the most likely way people cheat is by just using an engine on their second monitor";
"we don't flag a single game"; "if they play 2 games out of their first 3 basically perfect… the cheater queue"; "it rechecks after say 10
games… send a Discord notification"; "what if they turn them back on?"). Agreed with him:
1. **Results guard (new).** Solo and the Battle Tower aren't judged (the device would judge itself), so judge results the server sees:
   for each boss battle (solo, tower floor, online raid) record who played, their online strength (the fair-play strength and the 1 v 1
   rating, when they have one), the boss's level, win or loss and on which move, who hosted, and whether his moves were checked by a
   second device (and if not, why: no device could load Maia, the checker dropped, the devices disagreed). FIRST read what's already
   stored per battle (`boss_unlocks`, tower progress, raid results, match records, `unvouched`) and reuse it; add only what's missing.
   A scheduled check flags players whose wins are improbable for their strength (win rate, floors climbed, wins too fast), loose at
   first (few players: only the extreme, e.g. a perfect climb far above their strength, or a new account with no online games clearing
   high floors quickly). A flag: a line on `/admin/fairplay` with its evidence, left off the tower leaderboards while flagged, and a
   line in the Discord morning digest (alerts.ts). Never a ban, never the pool by itself.
2. **The way out of the pool.** No automatic release, ever. After `N` (10) pooled matches whose strength is clearly human (well below
   the pool's bars), the digest lists them: "looks human now: Release?" with the review page's link. A released player stays on a
   closer watch for a while (`FAIRPLAY` settings): one match at the one-match bar pools them again at once; on a second pooling the
   digest never suggests release again (a person decides from the whole history).
3. **Already built, keep:** the pool (new accounts 2 of first 10 at the one-match bar; 5 newest averaging 3,000), the deep re-check, no
   detection bans. Say in the decision note how Eric's "2 of the first 3" is already covered.
Read CLAUDE.md, `.claude/agents/fairplay.md`, `notes/briefs/rules-common.md`, `docs/areas/fairplay.md`, `docs/areas/ops.md` (alerts, the
digest), `docs/areas/bosses.md` (the tower, `unvouched`), the decisions `2026-11-10-engine-pool.md`, `2026-11-11-near-best.md`,
`2026-11-30-maia-online-checker.md`. Every threshold in `FAIRPLAY` (settings.ts). D1: an additive migration only. Simulate before you
tune: the existing cheater simulations, plus honest strong players (false flags per 1,000 at every strength) for the results guard.
Proven by: typecheck; the fair-play, server and core unit tests; a migration test; `e2e/fairplay.spec.ts` and the review page's specs;
the sim's false-flag numbers in the PR. A decision note of about five lines; `docs/areas/fairplay.md` updated. Push work in progress at
each real step. PR body in `.pr-body.md` (at most 40 lines). Commit AND push `.done` (`git add -f`), check `git ls-remote`, stop. No
PRs, no comments. Never name the Hidden Boss in player-facing text. Commits end ONLY with `Claude-Session:` and your link.
