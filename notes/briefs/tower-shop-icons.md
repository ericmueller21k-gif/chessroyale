# The seal's shop: every item drawn, the seal's lines, Extra Time 5 minutes, the counter, sounds and the ticket piles (Opus, effort high)

Effort high: art, copy and a number, plus animation, timing and two new sounds (Dec 7 evening adds).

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


**Eric, Dec 7 (~7:10 p.m. Central, on his iPhone; still: `notes/assets/tower-side/eric-dec7-shop.jpg`):**
6. **The counter (Eric, Dec 7, two messages):** the "Your items" slots sit below the countertop today. Change: the label says
   **"Your inventory"**, sits **above** the three boxes and spans their full width; the three boxes are **bigger** and stand **on the top
   edge of the counter, to the right of the seal**, on the same line he stands on (not on the counter's front face). Eric: "I see how you
   put it, like ... a 3D counter, but I think it just makes more sense to put them on the top bar of the counter. And you can make those
   boxes bigger." Every key size; nothing overlaps the seal or his speech bubble.
7. **The seal's "weird line":** a stray line still on the seal (look at the still: the gold line running from his eye down to the bow
   tie, and the white dashes by his mouth). Find what reads as a stray line and fix it at the art; say what it was.
8. **A purchase sound:** a typical short "bought it" sound on a successful buy. Reuse the game's sound setup and its volume/mute
   settings; make it in the same way the game's other own sounds are made.
9. **The ticket piles after a floor:** a floor now pays 30 (Dec 7). Today at most 6 tickets fly (`components/Ticket.tsx` `STACK_MAX`).
   Eric: "it should just do more stack, and then it can do multiple piles of stacking." Make every ticket earned land (30 is 30),
   in several neat piles side by side (say 10 a pile), quick enough that 30 doesn't drag (about the coins' pace). It comes **after
   the experience bar has filled** on the result screen, never at the same time: check the order today and fix it if not.
   A **sound as they stack**: a papery riffle, like running a thumb across the top of a deck of cards, the ticket twin of the coins'
   stacking sound (find the coin one and match its loudness and feel). Keep it light on a phone: one CSS animation per ticket, no
   per-frame JS. Update the e2e check at battle-tower.spec.ts that counts `.tk-fly` (it reads `Math.min(6, ...)` today) to the new rule.

**Lane:** targeted (art, copy, a number, animation and sound on the result screen; the tower shop and tower result specs). Branch `claude/tower-shop-icons` from origin/main. A decision note of about five lines
with Eric's words. Push at each real step. PR body (what changed, player-visible changes, checks old -> new, stills' paths) in
`notes/pr-body.md` ON YOUR BRANCH, push, stop. Don't open a PR. Commits end with only `Claude-Session: <your session URL>`. American English.
