# Boss crates' random riders: the build (Dec 5)

Model Opus, effort **high**. Odds work would normally run at xhigh, but the shop helper holds the one xhigh slot. The odds change here is
small, and an independent xhigh review runs before merge (full lane). Branch `claude/boss-crate-riders` from
`origin/claude/boss-crate-riders-mockup` (0e2fd6b98, itself on #997's `claude/crate-riders`). One PR; the director opens it.

## Eric, Dec 5
The five non-boss rides come only from boss crates. They show in the reel as shaded silhouettes of the ride, so you can tell which one it
is. A rider tile at **2%** of boss-crate opens ("I'd rather it be 2%"). **10%** of all boss-crate opens tease: the reel teeters on a rider,
then shoots past, bounces back or stops short. The boss's own ride, won from its own crate (Fischer Random's Mythic, odds unchanged),
always comes in one of the exclusive colors (Pearl, Rainbow, a third), which nothing else can roll. Eric: "relax", it's a small change.

## Already built on the base (the mockup helper's handoff)
- `crate-open/tease.ts`: the shoot, back and miss paths, plus `pathClicks`. `CrateOpenStage.tsx`: `path` and `pull` props, the rider fill.
  `timeline.ts`: `hold`, `RIDER_FILL`. `Crates.tsx`: a `rider` tile kind. `Items.tsx`: `bare` rides, framed by a live getBBox; move that
  box into `measure-rides.ts` (no getBBox per frame). `item-paint.tsx`: banded fills, Galaxy's fixed stars.
- Core: `EXCLUSIVE_COLORS` in crates.ts (Rainbow, Gold Leaf, Aurora, Galaxy), kept out of `ITEM_COLORS`.
- Mockups: `notes/assets/boss-crate-riders/` on `claude/director-notes` (Eric has them).

## Build
1. Settings (`packages/core/src/settings.ts`): the rider tile at 2%, taken from Common (40 → 38); the 10% tease; an even pick of the
   three teases. Defaults until Eric picks: the third exclusive color is **Galaxy**, and the tile shows the ride alone, shaded (row A).
   Drop Gold Leaf and Aurora from the code unless Eric picks one: keep only Pearl, Rainbow and the third.
2. The five rides leave the Beta Crate (its Mythic goes back to Tommy Gun and Parrot at their old odds).
3. The server's boss-crate roll: on the rider tile, one of the five evenly, in a normal color roll; the boss's own ride from its crate's
   Fischer Mythic always gets Pearl, Rainbow or Galaxy, evenly. Check every server and D1 path that validates a color (the helper's risk 1:
   a check that accepts only `ITEM_COLORS` would reject "rainbow"), and the locker, profile and trade views that look a color up.
4. `CrateOpening`: build the strip with rider tiles; tease only when the winner is a box (never on Transcendent or a rider); a plain stop
   under reduced motion. Fix the tease's extra clicks (risk 2: count one click per tile edge it settles past) and the fill's light pool
   (risk 3).
5. The odds text (the crate's odds panel and the Handbook if it lists boss-crate odds) and the crates tests (every tier's total, the
   rider's 2%, the exclusive colors never rolled elsewhere).

## Tests (helper budget, full lane)
Typecheck; core and server unit tests you touch; the crate-open e2e spec; every key size for the strip (`node scripts/key-sizes.mjs`).
Watch the tease and the landing frame by frame with real taps once (`npm run frames:boss` or your mockup script). Decision note
`docs/decisions/2026-12-05-boss-crate-riders.md`; update `docs/areas/shop.md`. Keep #997's ride-sound `SOUND_TO_MAKE` list.

## Report
Branch and head, PR title and body (players' changes, code, checks changed old → new, tests run), stills' paths. Don't open the PR or
wait on CI.
