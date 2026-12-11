# Review: PR #1369, art painted on first use (claude/eager-art at c11b13e5)

Boss lane's one quick review pass, read-only, Dec 11. Timings are from a Node probe on this container (one fast core, JIT warm): the
same code timed on the branch and on main (1078c011). A phone at 4x CPU is roughly four times these.

## 1. The warm-up now paints a whole animation's parts in one step (likely jank; sure of the mechanism, measured)

`BossEffect.tsx:143` `artSteps` makes one step per animation, and `sprite.ts:526` `paintAnim` paints every part that animation's frames
draw. `prewarmAnims`' 4 ms budget can't split a step, so each animation's paint is one uninterruptible task. Most of this paint was
already lazy on main (pose-cached limbs, pages, auras). Main painted it one frame at a time through `prewarmSprite` (one slice per
frame) or on first draw. Moo spaces its aura frames 200 ms apart on purpose (`Moo.tsx:262-267`, "a hundred and fifty of them together
would stall a phone for seconds"). `artSteps` runs before `bossUi.prewarm`, so it paints those auras first, one whole animation at a
time, and the drip then has nothing left to space out.

| Boss | Paint steps over 16 ms / over 50 ms | Longest step (branch) | Same animation on main (made only) |
|---|---|---|---|
| Folio | 8 / 7 | `folio.entrance` 246 ms | 0.4 ms |
| Ginger | 1 / 1 | `ginger-superice.grow` 139 ms | 1.6 ms |
| Sawyer | 6 / 3 | `sawyer.idle` 94 ms | 3.3 ms |
| Moo | 12 / 2 | `moo.flurry` 74 ms | 0 ms |
| Hollow, Tiger, Big Boy | 1-3 / 0 | about 23 ms each | |

At 4x CPU Folio's entrance step is about 1 s of frozen page, during the battle's first seconds while the entrance plays. The same steps
run on Home's raid screen: `prewarmBoss` (`BossStage.tsx:31`) uses `bossAnims`, which now uses `artSteps`, while the player is tapping.
**Fix idea:** make the steps finer. Use one step per frame (that frame's parts), or one per part name not yet made, so the 4 ms slices
can split them. Or paint parts in `artSteps` only for the 52 modules that used to paint at import, and leave the others to
`prewarmSprite` as on main.

## 2. The lazy-art test's limit is loose, and an eager paint already passes it (sure, measured)

`test/lazy-art-paint.test.ts:16` (`STEPS = 2000`). V8 block coverage merges straight-line code, so a paint costs far fewer "steps" than
the comment says. I measured two probe modules that paint at import: a 34 x 3 shadow ran 330 steps and an 18 x 17 shaded torso 1,795.
Both pass. **The test is already dodged:** `characters/sidekicks/smudgykeeper.ts:30` paints `SMOCK` (19 x 15) at import in an IIFE, and
the module runs 1,991 steps, 9 under the limit. The next highest are recluse-ages 1,809, zebra-dough 1,274, chandy-mate 1,219,
effects/hollow 1,170 and hollow 1,165, so lowering the number won't work. **Fix idea:** test the rule directly. Make the test
require that no `paint.ts` function (`canvas`, `toGrid`, `shade` …) runs while an art module loads (their coverage count is 0). Then fix
smudgykeeper's `SMOCK` (an `onUse`). The test also counts only `/packages/app/src/` scripts, but paint lives there, so that gap is minor.

## 3. Paints that moved out of loading and that no warm-up covers (sure, measured; low to medium)

These were made at import on main. They now happen the first time something is shown, outside `artSteps`:
- **Dash's Scramble Rush** (`DashRush.tsx:88`): `runUrl()` calls `dashRun()`, which now builds the pose on the rush's first render.
  That's 23 ms mid-power (0 on main). `DASH_HANG.hangSorry` also reads it, but `DASH_HANG` isn't one of the characters `artSteps` warms.
  Fix: call `dashRun()` in Dash's prewarm.
- **The God King's sword tip** (`GodKing.tsx:233`, `:390`): `KING_TIP` paints two flare swords on the first `KingSummon`/`KingCommand`
  render. That's 5 ms (about 20 ms at 4x) at the power's start. His body parts now paint on his first `GodKingSprite` draw (11.8 ms vs
  2.4 on main). `prewarmKing` has no callers, on main as well. Fix: read `KING_TIP` in the battle's warm-up.
- **Tick's still in Dash's bar** (`Dash.tsx:404`): 49.5 ms vs 21 on main. **Timber's foreman** (`Timber.tsx:103`): 39.7 vs 30.2. Both
  paint in a layout effect on first show, in the same task as the battle's first render. `sidekicks/blitz.ts` and `sidekicks/timber.ts`
  were on `FIGURES`' list (over 10 ms at 4x). This is not mid-play, but it adds to the first frame. Fix: add those two characters to the
  battle's `artSteps` list for Dash and Timber.

## Checked, no issue found
- **The merge in `BossCharacter.tsx`:** clean. It keeps main's `powerEffects`/`bossSounds` (#1367) plus the PR's `artSteps` in both the
  battle's effect and `bossAnims`. The `Anim` import is still used (`portraitAnims`). Main hasn't touched these files since.
- **A raid's boss or a random pick:** the battle's own effect warms `kit.ch` and `full.ch`, which covers the bar's figure and the side
  figure alike (`BossCharacter.tsx:302`), plus every power effect's character.
- **A lazy value read before it's made:** `lazyParts`' `set` trap keeps the parts each sidekick's `painted()` writes. No code copies or
  spreads a lazy parts record early. `joinParts` (recluse-ages) only paints when it's listed, and nothing lists it.
- **`lazyTable` over an array:** `SUPER_BLAST_FROM` is used as `...SUPER_BLAST_FROM` and works through the iterator. `Array.isArray`
  would say false, but nothing asks.
- **Painted twice:** `FOLIO_BAR` and `RECLUSE_BUST` share their figure's parts. `onUse`, `partsOnUse` and `dashRun` each make once.
- **Module cycles:** lazy reads happen after every module has loaded, so nothing new can hit a half-loaded import. The test imports
  each file in dependency order and passes.
- **The rank set** is baked at build time (`scripts/bake-emblems.ts`). Town sidekicks draw from baked sheets. The tower shopkeeper
  paints while its room loads (`ShopRoom.tsx:263`). I didn't check that this is under the room's curtain (low).
- **Frame hashes:** I didn't redo them. The author's hash covers both import orders but not every read order. Every module with a
  shared pose cache keys it by pose (pure), so read order shouldn't change pixels.
