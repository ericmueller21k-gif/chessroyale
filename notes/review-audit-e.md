# Review: PR #1302, audit E (board and town), head a3048db

Fresh reviewer, one read-only pass, Dec 6. Diff `origin/main...origin/claude/audit-e-board-town` (15 files, from main 1f5cc132).
Unit tests run once at a3048db: `board-logic`, `music`, `sound-return`, `town-gl-quads`, `keydown-layout-effect`: 5 files, 156 tests passed.

## Verdict: MERGE AFTER FIXES

One Major (the premove promotion call). The rest are Minor and can go in the same PR or a follow-up. Items 38 and 44 are right as they stand.

## Blocker

None.

## Major

**1. A premove promotion's picker now closes when the other side moves, which is the moment a premove is for.**
`packages/app/src/board/OwnBoard.tsx:127,150` (`promoAt(fen, interactive)`, stamped on every picker, premoves too).
- On main, a premove picker stayed open after the other side moved. Picking then called `addPremove`, the queue's listener
  re-rendered the board, and the turn effect (`OwnBoard.tsx:401`) played the move at once through `premoveQueueTurn`. That function
  already checks the premove against the new position: an illegal one is cancelled, never played. So on main the "stale move" risk
  didn't exist for premoves; it only existed for a normal picker.
- Failing case: a boss raid in Crowd mode (`Play.tsx:239`, premoves on). While the boss thinks (`replyMs` 700 / `bossThinkMs` 1200),
  you drag a pawn to the 8th rank and the picker opens. The boss moves about a second later and `fen` changes, so the picker vanishes
  under your finger. Nothing is queued, so you have to make the move again by hand on your own clock. Against a fast opponent a premove
  promotion is now almost impossible. Duel (`interactive={myTurn}`) has the same problem: there, `interactive` flipping alone closes it.
- The decision note records this as "the call". I disagree with it: the case the audit named (a later tap playing a stale move) can't
  happen with a premove, because the queue re-checks the move.
- Fix (about 5 lines): give a premove picker its own `at`, keyed on the board and not the position, for example
  `premove:${p.premove.key}`. Compare that against the current `premove?.key` (with `premovesOn()`), so it closes only when the board's
  premove key goes away or changes. Keep `promoAt(fen, interactive)` for normal and dark pickers. Add one `board-logic.test.ts` case:
  a premove picker survives a new FEN, and a normal picker doesn't.

## Minor

**2. The new forget counter can cancel a challenge splash's own theme on a slow device (music starts late, not at the splash).**
`packages/app/src/music.ts:714` (`splashMusic` calls `endRoom()`) with `:607` (`inUse` has no splash, `loadedFor` or `nextLoaded`).
- A challenge calls `roomMusicLoad(boss)` at the door. `splashMusic(boss)` then calls `endRoom()`, which takes `was = room ?? loadedFor`,
  the same boss, and schedules `forgetTheme(boss)` after `endFadeMs + 250` (1.75 s). Until `carried` or `battle` is set, `inUse()`
  doesn't list that boss.
- Failing case: on a slow phone, the boss's intro is still decoding 1.75 s after the splash starts, and the battle hasn't rendered yet.
  The timer runs, `forgets[boss]++` fires, and `loadTheme`'s new check (`music.ts:421`) returns null. The splash plays in silence, and the
  battle's `maybeStart` decodes the theme again from scratch.
- On main, the same timer deleted the files, but the decode stored itself back (the leak this PR fixes) and the splash played. So this
  is new, though narrow (the triage's "Decoded late … CI, Nov 24" path).
- The same gap applies to `bossMusic`'s new `forgetTheme(was)` (`:499`): if `next` goes N → other → N within one microtask, the async
  forget sees N not in use and throws away its preload.
- Fix: put the pending splash boss (set in `splashMusic`, cleared in `splashDone`) and `nextLoaded` in `inUse()`. `loadedFor` is
  safe to add too, because both writers set it before they forget.

**3. A tap that misses a piece button by a few pixels now cancels the promotion.** `OwnBoard.tsx:164`.
- `.promo` covers the whole board (`styles.css:804`, `inset: 0`). The buttons sit 8 px apart and are each 22% of the board wide, so a
  tap in a gap, or just off a button's edge, lands on `.promo` itself and cancels. On main, a miss did nothing.
- Failing case: on a phone with seconds left on the clock, you aim at the queen, miss by a hair, and the pawn goes back. You have to
  promote again.
- Fix (optional): wrap the four buttons in a row element and cancel only for taps outside that row's box. Or accept the risk: the move
  isn't lost and can be made again.

**4. (nit) A resize while you're inside a building leaves the town canvas blank until frames run again.** `Town.tsx:4001` (`resume`).
- `resume` calls `run(false)` only, and `run` returns early while `squeezed`, hidden or `held`. Coming out of a building with a page over
  the town (`squeezed`) after a resize inside it leaves the town blank until the page closes.
- Probably not visible, since the page covers the town, and it's under the black on the way out anyway. If it matters, add
  `if (drawable()) draw(performance.now())` in `resume`, as `restoreTown` already does.

## Checked and fine

- **The picker survives re-renders that aren't a position change.** It keys only on the `fen` string and `interactive`. A new `arrows`
  array (Play.tsx rebuilds it every render: the party picks, `now`), a clock tick, a vote count, `marks`, `decor` and `lastMove` don't
  close it. Those still clear `local`, as on main, so the pawn shows back on the 7th under an open picker. That's pre-existing and
  harmless: the pick still plays.
- **Play.tsx `canMove` flips** (a strike, Dash's stall, Hollow's note, the history browser, the last second). These close the picker,
  which is right: you couldn't move then anyway. The same flip clears `local` (`interactive` is in `deps`), so the pawn goes back and
  there's no ghost. When `interactive` returns with the same FEN, `canAct` is true again.
- **A Crowd vote's promotion.** `interactive` holds for the whole vote window and `fen` doesn't change inside it. The Crowd's waiting
  board (`Crowd.tsx:160`) has premoves only; its picker would also unmount at the screen switch on main, so Major 1 matters there less
  than in a raid or a duel.
- **Cancel puts the pawn back.** `cancelPromo` clears `local` and bumps `cleared`, which is in the layer's memo deps, so the board
  redraws without the pawn on its last square and `canAct` comes back. Premove and dark pickers never set `local`, so there's nothing to
  undo for them.
- **The tap that opens the picker doesn't also cancel it.**
  - Tap-tap moves are made on press-down, but on touch the board's `touchstart` calls `preventDefault` whenever a piece is selected
    (`OwnBoard.tsx:639`), so no `click` follows.
  - With a mouse, the `click` goes to the common ancestor of the press (the board) and the release (`.promo`), which is the wrap, so
    `.promo`'s handler doesn't fire.
  - The author's real-tap check agrees.
- **Escape.** The listener is in a layout effect keyed on `promotion` (the same object while open), and cleanup removes it. PageLayer's
  capture-phase Escape steps aside because `.promo` has `role="dialog"`. No other screen with a board has a bubbling Escape that would
  also fire.
- **sound.ts `loadFile`.**
  - The `files.get(url) === mine` guard is right: a decode that finishes after a forget is handed to its waiters but not kept.
  - A newer request for the same URL keeps its own promise, and a failed old decode no longer deletes a newer entry.
  - Forgetting a buffer that's playing doesn't stop it, because the source nodes hold it, so music already playing can't go silent.
- **Two rooms in a row and returning to the same door.** `roomMusicLoad` forgets only a different door's theme, and `endRoom` clears
  `loadedFor` before its timer. Coming back within 1.75 s finds the theme cached, or at worst decodes it again; it never plays silence,
  because `room` is set before `maybeStartRoom` and `forgetTheme` checks `inUse()` again inside its `.then`.
- **A battle's `next`.** `battle.theme` is updated before the `next` block, so Recluse's child → adult and beaten → transform keep the
  theme that's now due. The new tests cover this.
- **Town.tsx `drawable()`** (item 44).
  - After a context restore, `restoreTown` runs `run()` and `draw()` once `refilling` is false.
  - After the load, `loading = false` is followed by `run()` (`:3651-3662`).
  - Leaving a building runs `resume` → `run(false)`.
  - A held, squeezed or hidden town still draws on a resize. The town can't stay blank in any of the cases the brief names (see nit 4
    for the one corner).
- **paint-gl.ts** (item 38). Reading `this.poly` after `polyRoom(4)` also picks up a buffer that `polyRoom` reallocated. The other
  `polyRoom` callers (`:2278, 2306, 2372`) already read inside their calls. Exporting `GLCtx` only adds an export.
- **Docs.** The decision note and the area pages (`board.md`, `bosses.md`, `town-square.md`) match the code. If Major 1 is fixed, the
  decision note's "The call" line and `board.md`'s picker line need updating too.
