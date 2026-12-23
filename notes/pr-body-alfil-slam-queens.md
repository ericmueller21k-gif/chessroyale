# The Slam test counts every queen you take

"Alfil's Mammoth Slam right after a queen is taken" (`alfil.spec.ts`) failed on both tries of #1708's e2e run. On top of #1710, which
puts the boss tests back at Medium.

**Cause: the test's count, not the banner.** While a Slam is warned or under way, the test plays the engine's move. That move took his
queen, and the test counted only the takes it plays elsewhere, so the right "QUEEN SLAIN!" banner looked like one too many. The retry
failed for another reason: at Very easy he left your queen alone. #1710 answers that one.

**Player-visible changes:** none. Only a test and a note.

**Checks**
- Changed, in that test: your takes of his queen are counted in one branch → counted on every move the test plays. The queen it offers
  may be any queen move he can answer → never one that ends the battle. What it expects of the banners is the same: "QUEEN DOWN!",
  "QUEEN SLAIN!" and the triggered Slam's own banner, once each. It guards no rule in `eric.md`.
- The failure is too rare to repeat by chance: the old test passed 20 of 20 under load. So every take of his queen was forced through
  the branch that missed it, 20 tries each at Very easy. The old test counted 0 of 4 takes, the new one 5 of 5.
- In those forced tries he never took your queen in 1 of 20 (old) and 2 of 20 (new). That is the retry's failure, at Very easy.
- As it is here, at Medium: 20 of 20 passed under load (six at once on four cores).

Lane: light (one test and a note).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsBTUxJ7Smdi7VUfAx
