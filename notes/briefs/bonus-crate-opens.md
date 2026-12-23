# The bonus crate opens itself, on the spot (Eric, Dec 23)

Eric: "I think the solution actually is that you still get the crate, but it automatically opens it right there. So there's never an
opportunity for you to actually sell it. Like, so it says you got the bonus crate, and then it literally starts opening it for you. It
like loads it and opens it right on the spot."

Branch `claude/bonus-crate-opens` from main. Read first: `wave2-common.md`, `rules-common.md`, `docs/areas/shop.md` (The bonus crate, the
opening), `docs/decisions/2026-11-24-bonus-crate.md` and `2026-11-25-bonus-crate-review-fixes.md`, and on branch
`claude/random-items-rules` the report's gap 1 (why: a paid opening should not hand out another crate and key to keep).

## What it does
1. Same chance (`CRATE_BONUS.chance`, 25%), same pool, chosen evenly. The odds don't change.
2. The server rolls the bonus crate AND what's in it in the same op as the first item, and grants both items (and whatever that crate's own
   opening always gives, such as a boss crate's token) in the same transaction. **No crate and no key ever goes into the inventory.** A
   retry, a closed app or a lost answer gives the same two items, once. Both are in the locker even if you leave mid-opening.
3. A bonus crate's opening never rolls another bonus (Eric: "you can't just keep crating into other crates").
4. **Bonus crates players already hold stay theirs** and open as they do today. Don't convert or delete anything. No schema change if it
   can be helped: tell the director before you make one.
5. On screen: the first item's card lands as today and has its moment, then "BONUS CRATE!" with that crate's art, and without a tap that crate
   loads and plays its own real opening (its own banner, strip and card, the same code). At the end both items are in reach, so nobody has
   to hunt for the first one. Skipping works as in any opening. Reduced motion works. A slow or failed download of the second crate's
   drawings never strands you.
6. Every opening does it the same way: series crates, boss crates, level and reward openings, "Open another". The Welcome Crate and the
   champion capsule still roll none.
7. Words: the odds line, the Handbook, the crate page and the card say what happens now ("A bonus crate opens right away", in plain whole
   sentences). Nothing may promise a crate or key you keep. Admin and test switches (`?bonus=`) keep working.

## How to work
- **First** send the director a short plan and a video of the whole thing on a phone and on Eric's computer (1886x959), from a rough build. The
  director shows it to Eric before the rest is polished.
- Full lane (odds, items, the ledger): an independent reviewer follows. Prove: 2,000+ seeded openings at 25% and even; two opens at once;
  a retry after the answer is lost; leaving mid-way; an old app against the new server and the new app against the old answer shape.
- Existing checks that say a bonus crate is held afterwards will change: list each one, old → new. If one guards a rule in
  `docs/rules/eric.md`, tell the director first.
- Others in the same files: claude/shop-odds (session_01JuCWRvLq88oTfkmC4ibSHs: buy pop-ups), claude/languages-2-shop
  (session_01JuCWRrLBaXVJDSke5xh2sQ: moves the words), claude/money-fixes (session_01JuCWRvLfTQNGrNzD9inqFk: prices, the ledger). Tell each which
  components and functions you change.
- Not yours: the near misses in the strip. They're Eric's design and stay (Dec 23).
