Title: Chess Town: the crown's flames, the parrot and the Tommy Gun play in town

**Lane:** targeted (more figures animate in the town; frame rate measured). Brief: `notes/briefs/town-items-move.md`.

**For players**
- In Chess Town, a pawn wearing the **Fire & Ice Crown** now has flickering flames, the **Parrot** flaps its wing twice every 6 s, and the
  **Tommy Gun**'s drum key turns a notch, then a small puff leaves the muzzle, every 7 s. Yours, the bots' and other players'. No new text.
- The motion and timing are the locker's own. Unchanged: on a ride, far off, with reduced motion and past the 6th playing look, items stand still.

**How**
- A `TOWN_ITEM_FRAMES` line each, nothing else in the game's code. Frames painted once as the pawn is dressed, kept as patches:
  crown 24 of 53×43 px, parrot 13 of 24×30, gun 19 of 18×92, each lighter than the Candy Cane's 12 of 52×130.
- **Left out: the Gift-Wrap Tube's confetti.** An item has one loop; the confetti's 5.5 s and the twist's 1.5 s meet only every 16.5 s (88
  frames). It needs a second loop per item, more than a table line. The crown's embers and frost rest for the same reason.

**Frame rate** (`@perf`, slowed phone, 55 others, half wearing an item that plays; 11 runs each of main and this, in turns): no measurable drop.
- Our part of a busy frame, medians, main → this: first walk 7.4 → 7.8 ms, second 6.9 → 7.0. Mean change +0.15 ms (95% range -0.3 to +0.5).
- The whole frame: +0.5 ms of about 102 (range -2.6 to +3.8). No picture page packed again.
- The spec's "other scripts" check (under 2 ms a frame) failed 2 of main's 11 runs and 1 of this one's: already flaky locally, not from this.

**Changed checks (old → new)**
- `e2e/perf.spec.ts` "Chess Town busy … half of them wearing": the wearers' items, tube or cane in four colors → tube, cane, crown, parrot or
  gun in two colors. Its name says so; budgets and every other check unchanged.
- New `packages/app/test/town-item-frames.test.ts`: each item's frames sit inside its loop, and its CSS animations fit that loop a whole number of times.
- No check removed. No guard of `docs/rules/eric.md` changed. Clips and the key-sizes sheet (all 8 looked at): branch `stills/town-items-move`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRumSSWACBS2kap7TP5
