## A line said through a boss's entrance is placed again once he stands (the smudgy-words flake)

**Lane:** targeted (speech placement logic, `packages/app/src/speech.tsx`).

**The flake:** `e2e/boss-side.spec.ts:420` "smudgy's words said through his entrance…", desktop, on #1335's full run 48059762553 (passed on
retry): `bottom 435.95 over his head's top 485.65`, 49.7 px where at most 42 is allowed.

**Game or test: the game.** A frame-by-frame probe (his drawn top and the bubble's bottom every animation frame, from the line to 1.5 s
into play) showed the cause:
- Smudgy's entrance drops him in from the air. Its frames are 70 ms long and reach up to 35 px over where he rests (450 px against 485.6 px).
- SpeechBox's 100 ms check placed the line against whichever entrance frame it landed on: 436 px (the high drop frame) or 456 px.
- At rest the place still "fit". `stillFits` lets a kept line sit up to 54 px over his head (BUBBLE_GAP + TAIL_REACH), so a crouch
  doesn't move it. So the line floated 30 to 50 px over him (16 to 36 px more than its tail) for the rest of its life. Eric would see it.
- The test is right. It measures his head at rest, where the line should point.

**The fix:** a place taken while his figure's `data-anim` is `entrance` is placed again once it isn't. The line moves once, as he lands.
It's one rule for every boss (the God King's box carries `data-anim` too), with no number per boss. Placement itself and the keep rule are unchanged.

**Evidence (local, desktop 1366 × 768 and phone):**
- Before (main's speech.tsx), Smudgy desktop ×20: **1 failed**, `bottom 435.95 over his head's top 488.85`, 52.9 px (the CI signature).
- After, the spec's two tests (smudgy, moo) ×20 on desktop and phone: **80 passed**. In the probe, the gap at rest is 10.6 to 13.8 px (his
  idle's 3 px bob), against 29.6 to 52.9 px before.
- `npm run typecheck` passed. App unit tests: 246 files, 3,502 tests passed.

**Player-visible:** a line said while a boss enters, on a computer, now ends up a tail's length over his head at rest, where a line said at
rest already stands. No key-size sheet: the place at rest is the one the existing sheets show. Only the line's move as he lands is new.

**Docs:** `docs/decisions/2026-12-08-entrance-placed-again.md`, `docs/areas/bosses.md` (the kept-place rule), a lesson
(`.claude/LESSONS.md` "A figure's entrance is no pose he keeps", story in `docs/history/lessons.md`). This is the second fix in two days
caused by treating an entrance frame as his pose.

**Checks changed:** none.
