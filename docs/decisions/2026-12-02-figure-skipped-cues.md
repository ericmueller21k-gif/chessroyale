# A boss figure's cues on a slow tick (Dec 2, 2026)

**What:** main's run on 74b18a49 was red on a retry-only pass of `smudgy.spec.ts:283` on the computer: no `smudgyDrip` in the sound log.

**Why:** on a computer a boss casts where he stands (`Cast` → `InPlace`), so his figure's draw loop in `BossCharacter.tsx` plays the
cast's cues, each as its frame is drawn. That loop never caught up frames a slow tick jumped past; the corner sprites (`SpriteAnim`,
`framesSince`) have since Oct. Smudgy's `drip` sits on a 60 ms frame of `strike`. A player on a busy computer lost it the same way, and
so did any boss's short cued frame in his bar.

**The call:** fix the game, not the test. The figure looks up what it showed over the gap since its last drawing (`skippedFrames`: every
`SKIP_STEP_MS` (10 ms), the last `LATE_CUE_MS` (1 s)) and plays those frames' cues once, by tag. It reads what it shows from the same
pick it draws with, so a run cut off by a new one plays nothing of the old run. A unit test checks that every cued frame of every
kit is longer than the step.

**Proof:** the spec with the page's CPU slowed 6x (CDP, a temporary edit): before the fix 3 of 4 runs had no drip, the same error as CI;
after it 4 of 4 passed, and 5 of 5 plain runs on desktop. `app/test/sprite-cues.test.ts`.
