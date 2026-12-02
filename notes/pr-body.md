## What changed

- **The game, not the test.** On a computer a boss casts where he stands (`Cast` → `InPlace`), so his figure's draw loop in
  `BossCharacter.tsx` plays the cast's cues, each as it draws that frame. That loop never caught up a frame a slow tick jumped past.
  The corner sprites have done that since October (`framesSince`). Smudgy's `drip` sits on a 60 ms frame of `strike`, so on a busy
  computer he dripped in silence, and the same could happen to any boss's short cued frame in his bar. Now the figure looks up what it
  showed over the gap since its last drawing (`skippedFrames`: every 10 ms, the last second, only when a tick took over 20 ms) and
  plays those frames' cues once each.
- Decision note `docs/decisions/2026-12-02-figure-skipped-cues.md`; area page `docs/areas/bosses.md`; lesson in `.claude/LESSONS.md`
  and its story in `docs/history/lessons.md`.

**What players notice:** on a busy computer (or in a busy phone's bar), a boss's short sounds (Smudgy's drip) play a moment late
instead of not at all.

## Proof

- `smudgy.spec.ts:283` on desktop with the page's CPU slowed 6x (CDP, a temporary edit, not committed): **before** the fix 3 of 4 runs
  failed with CI's error (no `smudgyDrip`); **after** it, 4 of 4 passed. Plain runs on desktop: 5 of 5 passed, and 5 of 5 again on the final build (with the 20 ms guard).
- Unit tests (`app/test/sprite-cues.test.ts`, 4 new): a tick across the drip; a tick from the strike's start into its loop; on-time
  ticks skip nothing and a gap over a second is not looked at; every kit's cued frame lasts over 20 ms.
- Note: this PR's e2e run (the bosses area) doesn't include `smudgy.spec.ts`; main's full run will.

## Why main kept flaking today: the four flakes since 03:30 UTC

| Run (main) | Shard | Test | What failed | Cause | Status |
| --- | --- | --- | --- | --- | --- |
| e293eae6 | 2/15 | `town-chat.spec.ts:1521` phone | both tries hit 180 s (`others still see Cy`); the re-run passed | three phone towns drawing every frame on one software GPU made each step take about 2 s | fixed on main, a53a1445 (04:09) |
| c6e216d9 | 15/15 | `autochess-board.spec.ts:559` phone | `.ac-root` not there 5 s after `goto` | the first draw waited on the screen's chunk and `/api/auth/config` | fixed on main, 93b97aa0 (05:28) |
| fdce9247 | 3/15 | `autochess.spec.ts:1633` phone | `pawnOnB8` false | see below | **open**: proposal below |
| 74b18a49 | 5/15 | `smudgy.spec.ts:283` desktop | no `smudgyDrip` | the figure skipped a 60 ms cued frame | **this PR** |

**No shared cause in CI itself.** Each flake is code that assumed on-time frames or a quick load. The runner (4 CPUs, 2 workers,
software WebGL) is slow sometimes, but it isn't slower today than it was:

- **Shard times** (mean of each run's 15 shards, from 5 runs a day; today 8): Nov 25 16.0 m (15.2-16.6), Nov 28 16.3, Nov 30 17.0,
  Dec 1 17.6, Dec 2 17.3 (16.2-18.6). The longest shard: 17.7-22.3 m on Nov 25, 19.1-25.6 m today. About +8% in a week, a steady climb
  as the suite grows, with no jump today.
- **Red runs on main a day:** Nov 25 11 of 32, Nov 26 6/21, Nov 27 8/33, Nov 28 10/23, Nov 29 6/24, Nov 30 4/27, Dec 1 2/11, Dec 2
  4/14 (counting e293eae6's first attempt). Today is within the week's range.
- **Broken pipes** (workerd's `write(): Broken pipe`): in almost every shard of every run, 0 to 32 a shard (medians 5 to 7). The four
  failing shards had 2, 2, 10 and 11, so they don't line up with the failures. They're the browser dropping a connection as a test's
  page closes.
- **`TOWN_DOUBLED`** (on since Nov 29): the shard mean went from 16.3 m (Nov 28) to 17.0 m (Nov 30), part of the same climb. The town
  flake's cause was three towns drawing on one GPU, and the doubled plan played no part.
- **`e2e/helpers.ts` and the Playwright config:** helpers changed once since Nov 29 (6c3bef98, which adds `watchOpening`, used only by
  the shop spec). `playwright.config.ts` and `e2e.yml` haven't changed since. Neither is a cause.

So no change to the shard count or workers is proposed.

### Open: Auto Chess's cash-in pawn (autochess area, not fixed here)

`AutoChess.tsx` keeps a cashing-in pawn on its last rank for `CASH_LEAVE_MS` (220 ms) on a `setTimeout` started at the step, not at
the frame that draws it. On a busy page the pawn can come and go with no frame drawn in between, so the spec's once-a-frame recorder
never sees it, and a player on a busy phone wouldn't either. Proposed fix for the autochess lane (about an hour, `medium`): start the
220 ms from the first frame that draws the pawn (a `requestAnimationFrame` before the timer), and have the spec record the pawn with
a MutationObserver (LESSONS: a state under about 300 ms is recorded as the app sets it).

### Also seen

`town-street.spec.ts` on the phone took 8.6 to 9.9 m today, over the 6-minute limit for a spec file. Splitting it in two (one helper,
`medium`) keeps the slowest shard down.

## Checks changed

None changed or removed. Added: 4 unit tests in `packages/app/test/sprite-cues.test.ts`.

Lane: targeted (shared boss component). Typecheck and unit tests of the touched package pass.
