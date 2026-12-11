# The Hidden Boss's transformation theme: scheduled 2 s ahead, not 180 ms

Branch `claude/recluse-music-margin`. Fixes the cause of `e2e/recluse.spec.ts:442`'s flake (`music:start:recluse-phase3:late`, #1369's run).

**Cause.** The transformation theme's intro is due `musicAtMs` (300 ms) into the phase change, and the music code first saw the phase
change at that phase's first render (an App layout effect), about 120 ms in. That left 161-184 ms of slack, so a stall on a busy runner started the intro late.

**Fix.** The phase change's start is known from his fall on (his cutscene's end: `match.cutscene.until`, solo and online). `recluseMusic`
takes it (`changeAt`), and during the fall it returns `then: { theme: recluse-phase3, dropAt: changeAt + crackAt }`. music.ts's `wantNow`
switches to `then` `MUSIC.switchAheadMs` (2 s, a new setting) before its intro starts, once the beaten theme has started. A timer handles the switch.
Solo's phase change now starts at its planned moment (`cutsceneAt.until`), as online's `at` already does, so the drop scheduled ahead
and the board's crack keep one clock. The startSimul timer counts from that moment.

**What players see and hear:** no change. The beaten theme plays until the intro starts, then fades over 0.5 s as before. The drop lands on
the split, and the cutscene's length is unchanged. One edge: if Music is switched off or the page is hidden during those 2 s, the beaten theme stops early, as it already does during any switch's fade.

**Measured** (phone, local, a temporary slack probe that is not committed; 4 runs per tree): main 161, 170, 171 and 184 ms; this branch 1905, 1913, 1914 and 1916 ms.
The spec at :442 passed 4 of 4 on the branch and 4 of 4 on main. `music.test.ts` passes 87 of 87, and the app and core typechecks are clean.

**Changed checks (old → new):** none changed or removed. Added in `packages/app/test/music.test.ts`: `recluseMusic` with `changeAt`
returns `then`; the switch is scheduled `switchAheadMs` ahead from the fall, the beaten theme is held until the intro, and the drop lands on the split; and a
switch already due as the beaten theme starts plays the beaten theme first, then the transformation.

**Lane:** targeted (music.ts, App.tsx, solo.ts, settings.ts). Docs: decision `2026-12-11-recluse-music-margin.md`, plus 3 lines on `docs/areas/bosses.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvJ7Rde98TJoE4agUX
