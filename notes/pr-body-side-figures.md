On a 1920 × 1080 computer a Boss Battle opened with your pawn and the champion about 10% too big, then snapped them to size: about 0.06 s later on a fast machine, 0.7 s on one six times slower. Main's run on 67ac5701a caught it as a second try.

**Cause:** the figures are measured as the screen mounts, before the side menu round it takes its labels, which moves the board 76 px.

**What changed**
- `watchSides` (BossCharacter.tsx) measures once more as soon as the page is together, before the first frame is drawn. The sizes they end at are the same as before.
- `town.spec.ts`, "the arrow keys" (not a guard): lets the bots' walks end before it picks an empty lane.

**Players see:** on a computer, the figures at their size from the first frame.

**Checks**
- New in `e2e/board-edges.spec.ts`: the three figures' boxes at every frame as a battle opens, at the three computer sizes. Two places before the fix, one after.
- Changed in `town.spec.ts`: picks the lane at once → after nobody is walking. Nothing it checks changed.

Key sizes: phones and tablets don't use this sizing; the settled screen is unchanged, so no sheet.

Lane: targeted. Note: `docs/decisions/2027-01-02-side-figures-first-frame.md`; `docs/areas/bosses.md`, one line; a lesson.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
