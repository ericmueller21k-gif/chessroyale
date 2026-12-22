The `@perf` test "memory across two floors" was over its 40 MB limit on main. Most of what a battle held was the town you had just left.

**Cause.** `shim` (Town.tsx) puts its own `getContext` on the town's canvas for the tests' pixel reads, on every device, and never took it
off. That function holds the whole town. Preact keeps the elements of an old render in places (ErrorBoundary's first `<App />`,
TownPage's), so the canvas stayed, and through it the renderer and over 2,700 pictures.

**Fix** (`stop`, two lines). As the town closes, that `getContext` comes off and the town's two screen canvases are emptied.

| canvases, MB | Nov 27 (limit set) | main 8cca9d02 | this branch |
|---|---|---|---|
| floor 1's battle (the Stranger) | 3.1 | 41.5 | 5.6 |
| floor 2's battle (Big Boy) | 14.9 | 53 | 17.4 |
| floor 2's room, walked (canvases, bitmaps, textures; limit 80) | 40.0 | 81.7 | 45.9 |

- Floor 2's extra 12 MB is not a leak: about 10 MB is Big Boy's own effects, drawn ahead for his battle, as on Nov 27.
- When: 4.7 MB on Dec 7 (3deba3ca0), 41.3 on Dec 9 (69f1b3517), 5.5 on Dec 13 (5b655e531), 41.3 on Dec 15 (0cc6769f5). Which old render
  keeps the canvas changes from commit to commit, so the fix cuts what the canvas holds. The exact commits weren't bisected.

**What players see:** nothing changes. Over 1,014 frames with the town's canvas on the page, none was empty.

**Changed checks:** "memory across two floors" (`e2e/battle-tower.spec.ts`), its limits still 40 and 80:
- old: tagged `@perf`, run only by hand; new: no `@perf`, run by CI on every run that includes this spec (still phone-only). It measures
  memory, not frame rate, and this leak went unseen for two weeks because CI skipped it.

**Tests:** the memory test fails on main (41.5) and passes here on three runs of the final code (about 1.3 minutes each; not yet run on CI's browser); app typecheck passes.

**Lane:** targeted. No key-sizes sheet: nothing on screen changes.

**Also: rooms, the token dungeon and the Colosseum let go as they close.**
- A room's speech bubbles were kept as pictures for the life of the page (up to 61, about 0.2 MB each). They go as the room closes.
- The token dungeon's and the Colosseum's canvases are emptied as they close, as the town's are.
- The tower's battles with this: 5.0 MB (floor 1) and 16.8 MB (floor 2).

**What players see:** nothing changes. A bubble is whole on a second visit (stills, phone), and no emptied canvas was on the page in any
frame as either screen closed (phone and computer).

**Changed checks:** none more. **Lane:** light.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsGP9Zq6dHRqsbdAah
