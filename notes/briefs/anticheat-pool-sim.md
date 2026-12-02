# HunChess AntiCheat: simulate the silent pool (Opus, high; sim only, no product code)

**Eric, Dec 2:** "I have no issue with edge cases going into the suspected cheater pool, they will quickly start losing and I'm sure we
could test this today and show this is true." And: "7-10 is fine. Honest players will get slaughtered by cheaters, then we move them back
and reward them back their lost points, no harm done." The design is in `notes/briefs/anticheat-unify.md` (branch `claude/director-notes`):
none → watch → silent pool (matched only with pooled players, or residents at their level when the pool is small) → confirmed (a person
reviews for a ban) or auto-released after 7-10 clean games, with pool-game rating changes undone on release.

Read `CLAUDE.md`, `docs/areas/fairplay.md`, `reports/fairplay-duel.md`, the 1 v 1 sim `packages/sim/scripts/fairplay-duel-sim.ts` and
core `duel-fairplay.ts` on `origin/claude/duel-detection-simplify` (PR #1127). Branch `claude/anticheat-pool-sim` from it.

**The job:** extend the sim (or a small new script beside it) with the pool, and answer with numbers:
1. A population at launch-like mix (honest steady, improvers, returning, prepared players; engine users of each kind, including
   part-timers), rated games over a few weeks, the pool fed by today's bars.
2. **Honest players who land in the pool:** how many games until release, how their results go there (Eric expects they lose a lot),
   and that their rating ends where it would have been (the pool's changes undone).
3. **Engine users in the pool:** how many get confirmed, how fast, and **whether a cheater can game the release** (e.g. losing on
   purpose or playing clean for 7-10 games, then cheating again). Propose the simplest rule that stops that (release judged on clean
   move evidence, never on losing; a second pooling sooner and longer; whatever the numbers support).
4. Pool size over time and how often a pooled player has to be matched with a resident.
5. Which release number in 7-10 the numbers favor.
Report `reports/anticheat-pool.md` (plain sentences, `docs/rules/writing.md`): one page, numbers first. Push at each real step; a 6-line
report to me at the end. No product code, no PR. Commits end with only `Claude-Session: <your session URL>`. American English.
