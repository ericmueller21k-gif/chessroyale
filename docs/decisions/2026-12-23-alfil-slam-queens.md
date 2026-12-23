# The Slam test counts every queen you take (Dec 23)

"Alfil's Mammoth Slam right after a queen is taken" (`alfil.spec.ts`) failed on #1708's run: one "QUEEN SLAIN!" banner, none expected.
The banner was right. While a Slam is pending the test plays the engine's move, and it didn't count that move when it took his queen.

- Every move the test plays now goes through one function, which counts a take of his queen.
- It never offers your queen with a move that ends the battle.
- The retry failed because he ignored your queen at Very easy; the boss tests at Medium fix that (2026-12-23-boss-tests-medium.md).
