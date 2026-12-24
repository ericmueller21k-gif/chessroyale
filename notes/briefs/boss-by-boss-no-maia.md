# Boss by boss without Maia (Dec 24)

**Goal.** On a device that can't run Maia, each boss should be about as hard as he is with her. The levels are right on average (claude/boss-levels-2, its PR is
open), but three bosses are far off. Player's score, Easy, Medium and Hard together, both players, 42 games a boss a side, good to about 10 points
(`reports/easy-stand-in.md`, last section):

| Boss | With Maia | #1756 | Now |
| --- | ---: | ---: | ---: |
| Wrangler | 57 | 25 | 12 (much too hard) |
| Folio | 21 | 39 | 69 (much too easy) |
| Ginger | 30 | 54 | 67 (too easy) |

The tiger is 50 against 26 (too easy), Grex was 15 against 35 (too hard); look at them too if the same cause explains them.

**Why it matters.** Eric wants bosses easier, never brutal: Wrangler comes first. "Easier than Maia" is the kinder miss, but Folio and Ginger shouldn't be a gift on Hard.

**Do**
1. Read `docs/areas/engine.md`, `docs/areas/bosses.md` (those bosses), `BOSS_STAND_IN` in settings.ts and its two Dec 24 decision notes, `reports/easy-stand-in.md`,
   and `docs/decisions/2026-12-24-wrangler-drag-switch.md` (on claude/est-rating).
2. Find out WHY first: 10 to 20 logged games each. What decides them (a power, a won position he can't finish, a move the loose draw never makes)? Alfil's cause was one
   rule for every boss; look for another like it before any number for one boss.
3. Fix the cause if it's small. If not, one tunable per boss in `BOSS_STAND_IN` (how loosely he draws against the shared table), nothing cleverer.
4. Never change a boss's powers, his rules, or anything with Maia there. Very easy and tower floors 1 to 13 stay as they are.
5. Prove it: one run on GitHub's runners (batch.yml) with new seeds, those bosses at Easy, Medium and Hard for the 1400 and 2000 player, 42 games a cell or more, at
   most 20 machines. Then check the all-bosses levels are still in order (one run). Aim: within about 12 points of Maia, each level harder than the one below.

**Base.** Start from claude/boss-levels-2 (d80cdbaf0) until it's in main, then merge main. Branch `claude/boss-by-boss`. Targeted lane, a decision note of 250 words at most,
the report's new section, PR text in notes/pr-body-boss-by-boss.md on claude/director-notes (40 lines at most). Rules: `notes/briefs/rules-common.md`, `wave2-common.md`.
Send the director (session_01JuCWRvS8s1R844zXALBNfq) the causes as soon as you know them, then the sha.
