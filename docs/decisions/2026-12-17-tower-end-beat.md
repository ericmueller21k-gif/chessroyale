# A tower floor's end screen plays the battle's end beat (Dec 17, 2026)

- The bug: the Battle Tower floor's end screen (`EndScreen.tsx`, `Figure`) read only the kit's names for defeat, victory and smug, so 15 of 21 bosses (Boingo, Ginger, Grex, ...) stood idle after every floor, win or lose.
- The fix: one rule. `overShots` (BossCharacter.tsx) picks the end beat as `showing` does for the battle's end screen (`ResultDuo`): the kit's name for the moment or its own, a looping shot going straight to its loop, then the loop (a one-shot named as its loop holds its last frame). The floor's figure uses it, so the floor now plays the defeat once and then its loop (the Stranger's `defeatLoop`) where it used to repeat the defeat.
- Guard: `packages/app/test/boss-character.test.ts`, every kit: never idle on a win or a loss, and the floor's frames match `showing`'s.
- Call: the figure's box stays its idle's (one size on every screen); a raised prop (Ginger's cane on a loss) can reach a few pixels past it on a phone, touching the XP line above. Left for the director.
