## What changed

Eric, Dec 4: bosses off their platform's middle (Wrangler, Dash), Moo floating, the Stranger sunk on a black bar, Don Dough on a grey line, START over the difficulty row in a ~900 px window, the God King's crowns covered, the Stranger's words left at his spot while he struck on the board. Each had been fixed one boss or one size at a time; this fixes the causes once, for every boss.

- **No drawn ground shadows on any boss** (and the God King), wherever the page draws them: one rule in the shared drawing path (`sprite.ts` `standing`, used by `BossEffect.tsx` `frameImage` and `GodKing.tsx`). Every shadow is its own layer; none is baked into a body part (a unit test walks every rest frame). The select's platform keeps its own shadow; drop-in landing marks (specks) stay; the town keeps its own.
- **Centered by the body, soles on one line** (select stage): measured from each boss's idle drawing (`characters/stand.ts` `bodyOf`: the mean column of his body's pixels, props/shadow/glows out). No per-boss numbers (Big Boy's `STAGE_FOOT_X` is gone). Props named in each kit (`props`). A wide figure is drawn smaller rather than slid aside; its empty frame room is clipped sideways.
- **The stage sized to its room**: the platform size is measured from the room the grid leaves (`--bs-fit`) instead of `100dvh - 547px` / `625px`; where that can't hold a 110 px platform, the tiles give up just that height (`--bs-cap`). START can't sit over the stage or the difficulty row.
- **The God King's crowns** sit in front of his figure (his frame hangs ~10 px into their row).
- **A boss's words follow him onto the board** while a moment draws him there (`speech-place.ts` `awayFigure`); with no room by him they wait hidden, never shown where he isn't.

Measured (body middle − platform middle, soles − platform line, px): every boss within ±0.03 px at 390 × 844 and 1536 × 864 (table in the report; e2e sweeps every tile at 10 sizes).

**Not built (item 8, one scale for the pawn and every boss on the select):** it conflicts with Eric's Nov 12 sizes guard. Details in docs/decisions/2026-12-04-boss-stage-center.md.

## Player-visible changes

- Every boss stands on his platform's middle, at the same depth, on every screen size.
- No dark shadow under any boss or the God King (select, beside the board, a phone's bar, results, on the board).
- The Boss Battle screen never puts START over the stage; in short computer windows the tiles are a little smaller.
- The stage's platforms are bigger on large computer windows (they take the room there is).
- The God King's crowns show whole.
- A boss's speech bubble follows him onto the board.
- No text changes.

## Checks

Lane: targeted + boss lane visuals. Ran: typecheck; app unit tests (`stand-on-page.test.ts` new; `tower-side.test.ts` changed); `e2e/boss-select.spec.ts` (both projects) and `e2e/boss-smoke.spec.ts` (both projects).

New:
- `e2e/boss-select.spec.ts`: "every boss stands on his platform's middle by his body, his soles on its line, at every size; START clear of the difficulty row and the stage, no scroll (Eric, Dec 4)".
- `packages/app/test/stand-on-page.test.ts`.

Changed (old → new); neither guards a rule in docs/rules/eric.md:
- `e2e/boss-select.spec.ts` "the layout: … every boss whole on the stage": the figure's **canvas box** inside the spot → the figure's **painted pixels** inside the spot (its frame's empty room may hang past the spot since he's no longer slid aside; that room is clipped sideways).
- `packages/app/test/tower-side.test.ts` "no drawn pixel of any frame of his idle falls outside his box": frames rendered with `renderFrame(art, frame)` → `renderFrame(art, standing(art, frame))`, as the page draws them.

Eric's guards unchanged and passing: Big Boy centered (Oct 25), the computer sizes (Nov 12), two rows (Nov 2), never scrolls (Nov 12).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRryTRo2CNHKHQUajdi
