# Independent review: PR #1277, boss-crate riders (Dec 5)

Reviewed at head `db7f8718` (branch `claude/boss-crate-riders`), read-only, full lane, effort xhigh. Brief: `notes/briefs/review-boss-crate-riders.md`.

**Verdict: MERGE AFTER FIXES.** The odds, the roll, the retry path and the exclusive colors are right. One Major should be fixed before merge:
the `miss` tease ends with the line touching the rider, not on the winner. The fix is one constant and a test. The Minors are small and can
go in the same PR. m5 is a design question for Eric, and m6 is a nit.

CI at review time: `check` and `unit` were green; the full e2e run (15 shards) was still running. Read its result before merging.

## Major

### M1. The `miss` tease rests in the gap with the line on the rider's border, not on the winner
`packages/app/src/crate-open/tease.ts:81` (`const short = edge - 0.015`), used as the tease's rest at `:83` (`pf = … : short`) and by the
creep at `:94`.

- **What happens.** The tile step is 102 px: a 96 px tile, then a 6 px gap (`TILE_STEP = 96 + 6`; the track is a flex row with `gap: 6px`
  and no side padding). A `miss` tease (rider after the winner) stops at `edge - 0.015`. That puts the line's center **100.47 px** into the
  winner's step. That is inside the gap, 4.5 px past the winner tile's right side and 1.5 px before the rider's left side. The line is
  4 px wide (`.cox-line`), so it covers 98.5 to 102.5 px and overlaps the rider's border by 0.5 px. Its 18 px arrows reach 7.5 px into
  the rider tile. No part of the line is on the winner's tile. This was measured with the real `teasePath` and `timeline` at widths
  300 to 1000 (the math is in tile units, so it's the same at every key size):
  `{t:"miss", lands:false, into:100.47 px, visibleTile:null, restToRiderPx:1.53}`. The other two teases end well inside the winner
  (`shoot` 63.2 px, `back` 71.4 px), and all three landings end inside the rider (76.5, 20.4 and 20.4 px).
- **Failing case.** One tease in three is a `miss`, so about 3.3% of boss-crate opens end with the line on the rider's edge before a
  box drops in. The brief's check is "the landing paths in `tease.ts` end exactly on the winner at every key size". This case fails it. It
  also breaks "the shown landing always matches the item granted": players spend boss tokens on these crates, and to them it looks like
  the line landed on the rider and they got a box anyway.
- **Fix.** Keep the near miss on the winner's side of the gap. Set `short = edge - 0.12`. The line's center is then about 12 px before the
  rider: the 4 px line is fully on the winner's tile, and the arrows stay clear of the rider. Start the creep a little further back
  (`p1 = edge - 0.3` for `miss`) so the creep still reads as a creep. A rider landing's tip-over (`lands`) runs from wherever `short` is,
  so it needs no other change. Add one check to `crate-open.test.ts`: at the end of every tease, the whole line (center ± 2 px) is on the
  winner's visible tile (0 to 96 px of its step). If Eric wants the line resting right on the edge (his mockup's "stops short"), that is his
  call. Show him the two side by side.

## Minor

### m1. The boss's ride shows in colors it can never come in
`packages/app/src/screens/Crates.tsx:1059-1063` (`itemTile` → `decoyFinish`, colors from `ITEM_COLORS`) and `:727` (What's inside
previews every item in red).

- On a Transcendent spin, the second strip's decoys are the boss's ride in ordinary colors (a red or blue Balloon Pup). The crate page's
  Transcendent row also previews it in red. A ride from its own crate now always comes in Pearl, Rainbow, Gold Leaf, Aurora or Galaxy, so
  both suggest colors it can't have. The odds line right below says otherwise.
- **Fix:** give `itemTile` the crate. When `def === crate.ride`, draw the decoy's color evenly from `BOSS_CRATE_RIDERS.exclusiveColors`.
  Preview the ride in the What's inside row in one of them (Rainbow, say).

### m2. `cleanLook` keeps an exclusive color on any item, and as a second color
`packages/core/src/crates.ts:751-752`.

- `itemColor` now knows the exclusive colors, so `cleanLook` keeps `color: "rainbow"` on a Party Hat, and on any item's `color2`. No roll
  can make either one. Lobby, Squads and party looks come from the client (`lobby.ts:1337/1410`, `squads-lobby.ts`, `squads-party.ts`).
  A modified client could show a Rainbow hat to everyone in a match. Looks were already trusted from the client, so this isn't new
  exposure, but the exclusive colors exist to be scarce, and the fix is cheap.
- **Fix:** keep an exclusive `color` only when `d` is a boss ride (`BOSS_CRATES.some((c) => c.ride === d.id)`) and send anything else to
  red. Clean `color2` against `ITEM_COLORS` only. Add one line each to the "exclusive colors" test: a hat in Rainbow becomes red, and Hollow's
  Smog keeps a Galaxy `color` with an ordinary `color2`.

### m3. The internal handbook names only two of the four colors that come from nowhere else
`packages/app/internal/faq-content.ts:1295`, and from it `docs/internal/handbook.md`.

- The text is hard-coded: "…each as likely; **Rainbow and Galaxy** come from nothing else". Gold Leaf and Aurora don't come from anywhere
  else either, and the internal handbook must match the code exactly. The same paragraph also says nothing about a rider landing playing as
  a tease until its last move, so it reads as if every teeter misses.
- **Fix:** build the list from `EXCLUSIVE_COLORS` as `exclusiveColorsLine` does. Add half a sentence: "a rider landing plays the same
  teeter, then lands". Then run `npm run handbook:internal`.

### m4. The decision note, `shop.md`, ROADMAP and the PR body describe an earlier stage of the build
- `docs/decisions/2026-12-05-boss-crate-riders.md` says "colors Pearl/Rainbow/Galaxy" and "The third color is Galaxy … Gold Leaf and Aurora
  are out of the code". The same note later lists all five, and the code has five. `docs/areas/shop.md` still says "Galaxy is the third
  color".
- The note and the PR body ("What players see: Beta Crate back to 28 items, Tommy Gun and Parrot 0.2% each again") describe a change
  against #997. #997 was closed unmerged, so against `main` the Beta Crate doesn't change at all, and players see no difference there. The
  test diff confirms Beta's check is untouched apart from a comment.
- `ROADMAP.md:435` (added by this PR): "Built Nov 27: five … in the Beta Crate's Mythic". That's stale: they come only from boss crates.
- **Fix:** update the text. Keep the history line in the Nov 27 note, but make the Dec 5 note and `shop.md` match the code. Move the Beta
  line in the PR body out of "What players see".

### m5. The three flat rides read as a dark bar on the rider tile (a design question for Eric)
`packages/app/src/components/Items.tsx` (bare rides are framed on `ride.side.cell`), with the cells in `town/ride-cells.ts`.

- Magic Carpet's side cell is 100×30, Skateboard's 100×25 and Robo Vac's 82×31. In the 70 px rider art, each shows as a dark bar about
  16 to 21 px tall. You can see it in `build/key-sizes-tease.png` (the tablet cell's rider is a plain bar). Eric asked for silhouettes
  "so you can tell which one it is". In shadow these three are hard to tell apart. Shopping Cart and Rocket read fine.
- **For Eric:** keep row A, or use the mockup's row B (a pawn on the ride) for the flat three. The code already supports this with
  `pawn: true` on the tile.

### m6. (Nit) Two copies of the 220 ms settle
`tease.ts:75` (`const settleMs = 220`) duplicates `timeline.ts`'s `settleMs`. `buildStrip` samples the path up to
`T.spinMs + T.settleMs`, so changing one without the other cuts the tease's settle short or holds it. **Fix:** export the value from
`timeline.ts` and use it in both places.

## Checked and fine
- **Odds:** `BOSS_CRATE_STRIP` is 38/26/18/14/2 plus Rider 2, which sums to 100. Each rider is 0.4%, and `itemChance` over every item sums
  to 1 for every boss crate. Beta's items and odds match `main` exactly. No series crate, the Mythic Crate (built from `CRATES` only) or the
  Welcome Crate (`HUNCHESS_RIDES` leaves out `CRATE_RIDES`) can give a crate rider. Weekly Cup: `cupChestRides` leaves them out. Bonus
  crates and claw-won boss crates open through the same `openBossCrate`. Bots' looks use `ITEM_COLORS` only. Admin copies are red and only
  for admins. The Tower shop sells no rides.
- **The roll:** the server's `openingRng()`, never a test switch, with the same number of draws as before (the exclusive color takes one
  draw, as `pick` did). The exclusive color applies only when `fischer && def === crate.ride`, and only a `BossCrateDef` has `ride`. A retry
  returns the stored row (`openedItem`: `def` plus the stored `fischer` column), and `landedOn` reads only those two, so a retried open
  lands the same way. No stored-data or protocol change. The client never decides what was won.
- **The strip:** the landing tile comes from `landedOn` (a rider tile holding the real item and finish, a box of the item's tier, or
  Transcendent). A tease only happens on a box landing, and its rider tile is a decoy beside the winner. A rider landing uses the same path
  until its last move, with the same clicks relative to the rider: one per edge, with the extra one from `miss` only as it tips over.
  Reduced motion gives the plain landing (no path). The fill's flash is clipped to its tile, and the light pool rises after the fill.
  I ran `crates`, `weekly-cup`, `crate-open` and `handbook` tests locally: 111 passed.
- **Text:** the odds panel's Rider row reads "2.0%" and "5 items · 0.40% each", `exclusiveColorsLine` reads correctly, and the players'
  Handbook column, row and paragraph are right (`onlyHere` is derived, not hard-coded).
- **Screens:** at every key size the strip ends on the winner (`key-sizes-land.png`, `key-sizes-tease.png`). The What's inside panel only
  gains a Rider row for boss crates. When a tease or rider landing needs a new strip, the stage is set up again before it shows, so nothing
  shifts.
