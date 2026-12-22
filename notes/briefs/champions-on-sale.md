# Brief: champions go on sale (prepared, waits for Eric's price) (Dec 22)

Branch `claude/champions-on-sale`, from main. Eric asked on Dec 22 when buying opens. Everything is built (#1605): `SHOP.champions` in `packages/core/src/settings.ts` has `price: 500` (a placeholder) and an empty
`roll`, so Buy is grey ("Buying opens soon"). Read `docs/areas/shop.md` and the shop's decision notes first.

1. **Fill `roll`** with the seven champions the free capsule draws from (`WELCOME_GIFT.championCapsule`), one list both read if that's simple and each can still be changed alone. Price stays 500 until Eric
   says; one number to change, nothing else may hold it.
2. **Run every app, core, chess and server test with it filled**, and fix what assumed an empty roll (at its cause, no check made looser). List every changed check, old → new.
3. **Walk the whole buy in the browser** on phone and computer: odds shown before you buy, not enough coins, the buy, the opening, the new champion in the Locker, wearing him, buying again until all are owned (the last
   buy, then "all yours"), two taps at once, a lost connection in the middle (charged once, champion kept), a guest, the kill switch, an account that already used the free capsule. One at a time: never charged without
   a champion, never the same one twice.
4. **Words:** the Handbook, terms and odds window with a filled roll say what's true (chances per champion and per color, not tradeable, coins only). `docs/rules/writing.md`, American words.
5. The God King's own Locker words ("Champions aren't on sale yet") go away by themselves: check.

Full lane (money, odds, stored data): a fresh reviewer comes after you; label `full-e2e`. Don't merge anything, don't touch production or any account. PR body (at most 40 lines) to
`notes/pr-body-champions-on-sale.md`; the buy's sheet at every key size, light and dark, on `stills/champions-on-sale`. One push when done, then the full sha to me and the layout watch
(session_01JuCWRu7VBPuoGq9pCztUtj).
