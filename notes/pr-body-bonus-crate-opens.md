## A bonus crate opens itself, on the spot

Eric, Dec 23: "you still get the crate, but it automatically opens it right there. So there's never an opportunity for you to actually sell it."

**Lane: full** (what an opening gives, and the ledger). Branch `claude/bonus-crate-opens`. No schema change. Decision: `docs/decisions/2026-12-23-bonus-crate-opens.md`; area page: `shop.md`.

The server rolls the bonus crate and its item (and that item's etching) with the first item, in the opening's one ledger op. Both items are in the locker at once, a retry answers the same two, and no crate or key is held. The chance (25%) and the pool are unchanged, and a bonus never rolls another.

### What players see
- After the first item's card, "BONUS!" shows with the crate for about two seconds and no button. Then that crate plays its own opening, with no tap.
- The end card has a tile for each item, with its name and rarity color. A tap changes which one is big.
- Before "BONUS!" (1.3 s): Wear wears the item and the bonus still comes. Done and Open another bring the bonus at once, and work as usual on the end card.
- Leaving part way comes back to the end card with both items.
- Odds line and Handbook: "Opening a series or boss crate also gives a bonus item 25% of the time. It comes from one of N crates, each equally likely, at that crate's own odds. A bonus item never gives another." The Handbook's label is "Bonus items:" and the crate page's row is "Bonus item · 25%".
- Bonus crates and keys already held stay, open as before and roll no bonus. While they're the only ones you hold of a crate, its page says "A bonus crate gives no bonus item." in place of the odds line and its 25% row.
- "each as likely" → "each equally likely" in the Handbook, the Shop's boss crate and bundle lines, the boss crates' ride line and the Welcome Crate's page.
- On a phone 780 px tall or less, the end card starts higher with a smaller picture, so Done stays on the screen.

### Checks changed, old → new (none guards a rule in eric.md)
- `shop.spec.ts`: "Bonus crates · 25%", "chance of a bonus crate" → "Bonus item · 25%", "also gives a bonus item". Its ride line, `handbook.test.ts` and core `shop.test.ts`: "each as likely" → "each equally likely".
- `crate-banner.spec.ts`: the card with OK, the crate and key held after → opens itself, both items, nothing held. A fast Done, and a double tap on OK → Done, Wear and Open another before the bonus. New: a reload part way; a Transcendent ride whose drawing never downloads (360 x 640, with and without reduced motion); a bonus crate held from before, and its page's line.
- Server `bonus-crate.test.ts`: a crate and its key in the op → two items, no crate or key. A retry answers item and bonus → the same two items. New: etching (from a series crate and from a boss crate), a failed write, an item gone, two opens with one crate.
- `claus-crate.test.ts`: its bonus is a held crate and key (4 keys after) → an opened item (3 keys, none held).
- Core `bonus-crate.test.ts`, `crates.test.ts`: the key rule (`opensWithKey`) is gone with its checks; the odds words. App `bonus-crate.test.ts`: key and OK → no button; the words; the banner's times.

### Results
- Unit: 295 passed in the 13 files run; typecheck clean. 2,000 seeded openings: about 25%, evenly spread.
- e2e: `crate-banner` passed, phone and computer. `shop`, `claw`, `welcome-crate`: 56 passed, 1 failed (the Boingo's crate buy), from running one file's tests side by side: they share one admin account. Run alone it passed 4 of 4. After the review's fixes: `crate-banner` again, and the `shop` tests whose words changed, all passed.
- Stills, every key size, light and dark: branch `stills/bonus-crate-opens`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRukX8vxoUwk25BKmpn
