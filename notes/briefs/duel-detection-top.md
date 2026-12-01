# 1 v 1 detection: top-rated players and part-timers (Opus, xhigh, alone; `fairplay` with `engine`; FULL lane)

**Eric, Dec 1:** "keep cranking out on what we can do to improve this for cheater detection, because we can't claim that we're good at
flagging for cheaters if we can't actually do it, and it needs to be quick." v1 + v2 merged in #1120 (read `docs/decisions/2026-12-01-duel-
detection*.md`, `reports/fairplay-duel.md`, `docs/areas/fairplay.md`, core `duel-fairplay.ts`, server `fairplay-duel.ts`, and the three
reviews: `git show origin/review/duel-detection-v2:review.md`, `…-v2-delta:review.md`, `…-v2-delta2:review.md`).

**The two gaps it left, from its own report:**
1. **Past Maia's range (rating's top past 2500):** every-move engine users settled at 2400 are reviewed 13% within 30 games (watch plus
   one game of 16+ only). The last delta review: "No honest 2400 or 2700 game reached 16 agreed evidence (max 12.8; 400 careers)", and
   the watch there is noise (385 and 922 per 1,000 honest at watch at 2400/2700).
2. **Part-timers:** engine on 30% of moves almost never reviewed; 40% 25% within 30 games; slow climbers reviewed 1% (84% at watch).

**The job: close both as far as the honest numbers allow, branch `claude/duel-detection-top` from origin/main.**
- **Top players:** set bars past the range from the held-out data at 2300-2800 (one game, two in a row, the games' sum), so engine
  users there are reviewed within a few games; and use the engine server's deep check where it truly separates (e.g. a watch player
  past the range: their critical moments at full depth, how often they find the only move a strong human misses). Make the watch past
  the range mean something (or quieter), so it doesn't flood the server's tiers. Measure, don't assume.
- **Part-timers:** look for the signal that separates a 20-40% engine user from an honest player over many games: the estimated share p
  across games, its consistency, critical-moment selectivity (engine moves concentrated where it matters), accuracy that jumps by game.
  Add only what the sim shows separates.
- **Never** a ban or the pool; a review on verified, priced moves only; the anchor, look-back and climb rules from #1120 stay unless the
  numbers say otherwise (then say so and why).

**The honest numbers lead** (held out = Stockfish's limited strength): steady 1500-2100 stays at about 10 per 1,000 over 30 games or less;
2400 and 2700 honest, improvers, returning and seeded new accounts no worse than #1120's report. Report engine users by type and rating
(after game 1/2/5/30), including 2400 and 2700, part-timers at 20/30/40%, slow and fast climbers.

Prove it: unit tests, one sim run at the chosen setting, typecheck, `fairplay.spec.ts`. Decision note (< 300 words); the area page; the
Handbook and privacy lines stay true (say if they change; `docs/rules/writing.md`). Push at each real step; PR body to `notes/pr-body.md`
(< 40 lines, honest numbers first). Don't open PRs or wait on CI. Run `npm run typecheck` before every push. Commits end with only
`Claude-Session: <your session URL>`. American English. Report in 10 lines.
