# The seal's shop: every item drawn, the seal's lines, Extra Time 5 minutes (Opus, effort medium)

Effort medium: icons, copy and one number, plus a type change so it can't happen again.

**Eric, Dec 7 (the tower shop on his computer, live):** "He says he's stocking the shelves. Come back soon. But there's clearly stuff on
the shelves. Also, I see nothing drawn for some of these ... We need to make sure we've drawn things. Also, I don't think we need 30
seconds on your clock extra. That's like nothing. If anything ... an extra 5 minutes. That might be more realistic."

**The causes (director, from main):**
- `packages/app/src/town/TowerShop.tsx` `ICONS` is `Record<string, ...>` and holds 6 icons (dice-block, extra-pawn, slow-start,
  reinforcement-bishop, comeback-knight, extra-life). The 7 other ready items (extra-time, extra-strike, sleepy-bosses, pawn-pair,
  crystal-ball, reserve-rook, queens-return) draw a blank square, and nothing stops an item shipping without one.
- The seal's `says` (`packages/app/src/town/shops/shops.ts` around line 189, the tower's `aside`) are the lines from before the shop was
  stocked ("I'm still stocking the shelves. Come back soon!" and two more).
- `TOWER_SHOP.extraTimeSeconds` is 30 (settings.ts).

**Do:**
1. Make `ICONS` a `Record<TowerItemId, ...>` (every item, Second Stand included even though it's off), so a missing icon fails the
   typecheck. Draw the 7 (8 with Second Stand) in the same style as the 6 there (32 x 32 viewBox, the `tws-ink` look, a tint each), each
   reading at a glance as what it does (a clock for Extra Time, two pawns for Pawn Pair, a rook, a queen, a crystal ball, a strike, a
   sleeping boss...). Look for any other place that draws tower items by id (the God King's menu, "Your items", TowerItem.tsx) and make it
   share the same icons and the same complete Record.
2. New lines for the seal, for a stocked shop (2 or 3, his voice; `docs/rules/writing.md`), and keep "come back soon" only for a truly
   empty counter if the shop has that case.
3. `extraTimeSeconds` 30 -> 300, and every text that says 30 seconds (the item's `line` "You get 30 more seconds on your clock.",
   docs/areas/battle-tower.md, the internal handbook via `npm run handbook:internal`, the players' Handbook if it says it). Check the
   clock's display handles a bank over 10 minutes.
4. Checks: one focused e2e check in the existing tower shop spec: every item on the shelf has a drawn icon (non-empty svg). Update any
   check that read the old line or 30 s (list old -> new). Typecheck, the unit tests you touch.
5. Stills: one sheet of all 14 icons at shelf size and 2x, and the shop at a phone and a computer size, under
   `notes/assets/tower-shop-icons/`. Every key size for the shop screen (`node scripts/key-sizes.mjs`).

**Lane:** light (art, copy, a number, a type). Branch `claude/tower-shop-icons` from origin/main. A decision note of about five lines
with Eric's words. Push at each real step. PR body (what changed, player-visible changes, checks old -> new, stills' paths) in
`notes/pr-body.md` ON YOUR BRANCH, push, stop. Don't open a PR. Commits end with only `Claude-Session: <your session URL>`. American English.
