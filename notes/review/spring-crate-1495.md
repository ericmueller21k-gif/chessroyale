# Review: PR #1495, Spring Crate #1 (full lane, Dec 17)

Head reviewed: `1efc81de` (branch `claude/spring-crate`, the magic half merged in). Fresh, read-only reviewer, effort xhigh.
Brief: `notes/briefs/spring-crate-review.md`. Spec: `notes/briefs/spring-crate.md`.

**Verdict: no BLOCKING findings.** The odds, the carrot's colors and the money paths are right. Eight nits below, none of which
changes odds or money. The two worth doing before merge are 1 (a player sees it on every Spring opening) and 2 (Shop copy).

## What I ran

- Typecheck: `npm run typecheck`, exit 0.
- Unit tests, from the root config: core `crates`, `shop`, `spring-magic`, `scoresheets`, `weekly-cup`, `trades`; server `crate-buy`,
  `admin-copies`, `bonus-crate`, `mythic-crate`, `looks-from-locker`, `residents`; app `handbook`, `internal-handbook`,
  `town-frame-report`, `locker-pick`. 16 files, 328 tests, all pass.
- One note: run from `packages/core` with its own config, `crates.test.ts:484` (100,000 boss-crate opens) timed out once at 5 s under load.
  It takes the same time on `origin/main` (4.8 s vs 4.4 s here, alone), so it isn't from this PR. The root config passes it.
- CI on the head: `unit`, `chess` and the e2e `plan` were still queued when I looked. No e2e run here, per the brief.

## 1. Odds and money (checked, all right)

- **Tier odds.** `spring-1` copies Winter's strip (40/26/18/14, Transcendent 2) and its 80/20 second spin, with 3, 2, 2, 4, 3, 3 items.
  The odds panel shows Carrot Sword, Easter Basket and Rabbit in a Hat at 0.53% each, and the hood, staff and hose at 0.13% each, which is
  2% × 80/3 and 2% × 20/3. `liveStrip(spring)` is the whole strip.
- **The carrot's colors.** `rollCrate` (`crates.ts:799-800`) draws its color once, weighted from `CARROT_COLORS` (80/10/10 from
  `SPRING_CRATE.carrot`). That is the same single draw as every other item, so the draw order for everything after it is unchanged.
  The 60,000-seed test confirms the split.
  Every place a color is copied or checked:
  - `cleanLook` (`crates.ts:875`) keeps a carrot color only on the carrot (anything else goes to orange), and it sends a carrot color
    on any other item to red.
  - Admin copies are orange (`admin-copies.ts:36`).
  - `ItemLayer` never draws the carrot in a non-carrot color (`Items.tsx` ItemLayer).
  - Reel decoys use the carrot's own odds (`Crates.tsx:1197`).
  - Trades copy the stored row, so a color can't change in a trade.
  - The Forge Crate, the Weekly Cup chest and bot looks never roll the carrot (their item lists exclude it). Residents roll only from
    common boxes.
  - Nothing calls Yellow "shiny": the name is "Yellow", and the test checks it.
- **`only`.** `MYTHIC_CRATE.items` filters out `only` crates (`crates.ts:564`), and the Forge Crate draws from that list. The test checks
  all 17 items against every other crate, the Forge list and the Welcome Crate. The Mythic Crate still holds 8 items, so its odds are unchanged.
- **The bundle.** `bundleCrates()` follows `SHOP.cardCrates`, so it is Winter, Beta or Spring at 95%/3 each, plus Mythic at 5%. The words
  (`offerLine`, the Handbook) are computed, and the server test's draws were updated correctly.
- **The bonus pool.** `bonusPool()` is `[...CRATES, ...]`, so Spring joins it (13 → 14 crates). The disclosure line is computed from the
  pool's length, and the internal handbook shows 14. This is as recorded in the decision note.
- **Price and buy.** `SHOP.prices.spring = 75`. `isCrateOffer` uses `Object.hasOwn(SHOP.prices)`, `cardCrate("spring")` returns
  `spring-1`, `buyShopCrates` charges `offerPrice("spring")` in one ledger op, and the Belgium gate is route-level, so it covers this offer.
  `openCrate` takes `crateDef("spring-1")` like any series crate. Test switches stay behind `TEST_SWITCHES`. Admin grants take any `CRATES`
  id, as before. No schema change.
- **What a client can send.** It can name the offer `spring` (sold), the crate `spring-1` (needs a held crate and a key), or a look.
  Looks go through `cleanLook`, which never checked ownership; this PR keeps the carrot's colors on the carrot alone. See nit 6 for the one
  gap.

## 2. Eric's spec (met)

- **Hood.** It is always white (fixed `#fbfbf8` fur), and only the inner ears take the rolled color. The face shows through a hole wound
  the other way, eyes on the pawn's eye line. The ears hang down the sides (decision note: the 9-point rise cap). See nit 7.
- **Basket.** The eggs are fixed pink, purple, yellow, blue and green. The body takes the first color and the handle the second. It is a weapon.
- **Carrot.** It is orange, with yellow 10% and purple 10% (`#8b5cc7`, a medium purple, which isn't "super light"). It shows the normal purity
  looks at 95/50/10/0% in the stills.
- **Staff.** It is black, with its tips in the first color and the strand in the second. It is the cane's own strand code, now
  `strandRound`/`strandParts` with the same `ia-strand/ia-mote/ia-pop` CSS. The cane's output is unchanged: same mid samples, same parts.
  Its town spec equals the cane's, and a test checks that.
- **Hose.** The nozzle and handle take the first color and the hose the second. Three drops squirt in the last ~20% of an 8 s loop, and
  nothing moves otherwise.
- **Magician item #2.** Rabbit in a Hat (Legendary head). Commons and uncommons match Winter's count. Eric gets the list in the PR body.

## 3. Lag (no new per-frame cost in the town)

The town paints each look's frames once and picks one per draw by a shared clock (`you-look.ts`, `render.ts`).

- The staff has the cane's spec: 12 frames, a patch about the cane's size.
- The rabbit and the hose have 8 frames each, of small patches.
- A figure plays only the first animated item it wears, and `othersLooks` is still 6.

So the cost per frame is the same, and atlas use is about one more cane-sized patch set at most. Outside the town:

- The hose animates three `<g>` (transform and opacity), and the rabbit animates one. That is fewer nodes than the cane.
- Both sit inside the same reduced-motion block. They are hidden or at rest by default (`.ia-squirt` opacity 0), so still cards show no drops.

The helper's frame-time numbers (worn vs. none) match.

## 4. Key sizes

Helper A's stills cover the Shop, Crates, opening, reveal and fit sheets. Helper B's cover fit sheets, three animation moments and the
profile at all 8 key sizes. Fit on every skin, both sides, is clean.

- A's crate-page and reveal stills were taken before B's merge, so the staff and hose tiles there are blank. On the head, every one of
  the 17 items has `ITEM_ART` and `FRAMES`. Every head and face item has `ATTACH`, and both skins have `SKIN_ANCHORS`.
- The black bars on the 1024 × 768 cells show on the Crates sheet too, so they come from the sheet itself.

**The Shop at 1366 × 768: acceptable, keep it.** All five crate names wrap to two lines in the same way, so the row reads evenly.
Nothing is hidden, and the whole row stays above the laptop's fold, which was the point of audit item 12. Only "Crate Key" fits on one
line. The one tight spot is "HunChess", which fills its card to within a few pixels at 1366 and at tablet-across 1024 (see nit 3). Making
every name fit on one line would take a much smaller font, or names without "Crate", and the two-line names read better.

## 5. Text against writing.md

- The Handbook and odds lines are plain whole sentences: "The Spring Crate's items come from no other crate. The Carrot Sword comes in
  its own colors: Orange 80%, Yellow 10% or Purple 10%."
- The crate blurb is fine.
- The item descriptions follow the house style for two-color items ("Body in one color, fins and nose in another"), and they are
  flavor text.
- One copy mismatch: nit 2.

## Nits (none blocking)

1. **The opening's title: "#1" collides with the "g" of "Spring".** `Crates.tsx:1527`, styled by `styles.css:8560`.
   - Why: `.ff-title` has `line-height: 1`, and the series line (`.crate-series`, block) sits right under it. Spring is the first series
     crate whose name has a descender, and the phone and laptop opening stills show "#1" overlapping it.
   - Fix: `.ff-title .crate-series { margin-top: 4px; }` (the box stays fixed, only taller for every series crate). Or give the series
     line `line-height: 1.4`. Look at Winter's opening after the change.
2. **The Shop card's line leaves out the magician.** `Shop.tsx:246` says "A crate of Easter and spring items.", while the crate holds a
   magician set and a garden piece (its blurb: "Easter eggs, a magician's tricks and a garden hose").
   - Fix: "A crate of Easter, magic and garden items." It is about the same length and wraps the same at six a row. Update
     `e2e/shop.spec.ts` only if it reads the line; it doesn't today.
3. **The six-up name size is tight, and the fit check can't see a word overflow.** `styles.css:7127` uses 15 px names at about 92 px a
   card, and "HunChess" spans the card nearly edge to edge. The check at `e2e/shop.spec.ts:2118` measures the `strong` box with 4 px of
   slack past the card's border. A grid item's box takes its longest word's width, so a name poking 4 px past the border still passes.
   - Fix: `font-size: 14px` for `.shop-cards .shop-card strong` at six-up. Tighten the check to `r.left < b.left || r.right > b.right`
     (the card's own border box).
4. **The internal handbook leaves out the Spring Crate's exclusivity and the carrot's odds**, which are numbers from the settings
   (`SPRING_CRATE.carrot`). Its crate section in `packages/app/internal/faq-content.ts` (the boss-crate paragraph is at line 1341) covers the
   boss rides' exclusive colors, but not this.
   - Fix: after the Mythic Crate's line, add the same sentences the players' Handbook builds (`ownColorsLine(c)` for each `only` crate,
     plus "items come from no other crate"), then run `npm run handbook:internal`.
5. **The locker's sort ranks every carrot color as the rarest ordinary color.** `Crates.tsx:112-114`: `colorIndex` gives an unknown id
   `ITEM_COLORS.length + (-1)`, which is Pearl's index. An 80%-likely orange carrot therefore sorts as if Pearl.
   - Fix: rank an `ownColors` color by its own weight, e.g. place it after the ordinary colors with orange first. Or leave it, since it
     is cosmetic and affects one item.
6. **A boss ride now accepts a carrot color in `cleanLook`.** `crates.ts:875`: the boss-ride branch calls `itemColor()`, which now also
   finds `CARROT_COLORS` (`crates.ts:102`). A modified client could show a boss ride in "Purple" (carrot). This is harmless next to the
   exclusives it can already name.
   - Fix: in that branch, accept only `ITEM_COLORS` and `EXCLUSIVE_COLORS`, e.g. `(EXCLUSIVE_COLORS.find(...) ?? ...)`, or check
     `!CARROT_COLORS.some(c => c.id === v.color)`.
7. **For Eric to see: the hood's ears hang down, so at avatar size it reads more like a lamb or a lop-eared hood than a bunny.** This is
   `Items.tsx:1675`, and the call is in the decision note. The Common Bunny Ears reach y ≈ -7 within the rise cap, so upright ears that flop
   over at the tips would fit if Eric prefers. Put both in the PR body's veto list.
   - Also, a shiny hood shines only on its small inner ears, since the white fur is fixed and the shine sits on the painted part. That
     follows "always white". Mention it in one line.
8. **Admin pages name a carrot's color by its id.** `trade-reversal.ts:152` and `payments-admin.ts:574` look colors up in `ITEM_COLORS`
   only, so a traded carrot shows as "Carrot Sword (carrot-orange)".
   - Fix: use core's `itemColor(id).name` in both. This is admin-only.

Checked and fine, for the record:

- Residents' seeded lockers can now hold Spring commons (`residents.ts:239` `SEED_CRATES` = every crate with commons). This is
  consistent with Winter and Beta, and it shows the crate off in town.
- The Show unowned guard (`e2e/shop.spec.ts:1531`) counts from `CRATES`, so it needs no change.
- The changed e2e checks are counts only: crate rows 3 → 4, Shop cards 5 → 6, six a row at 1366. List them old → new in the PR body.
