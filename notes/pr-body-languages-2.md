# Languages: the whole game says its words through t()

## What changed
Every screen's own words now come from `packages/app/src/i18n/<area>/en.json` (about 4,600 texts in 30 folders): the front door, the matches, the shop, the boss battles, the Battle Tower, Chess Town, the dungeon, the Colosseum, the claw machine, the chats, Daily Quests, the Weekly Cup and the welcome walkthrough. Translations of the new texts come next.
- Texts core or the server also needs keep their English there, and tests hold the two to the same words.
- A quick chat line shows in the reader's own language, whoever sent it (picks travel as ids).
- Percentages have no space before the sign in any language, so the odds chips keep their size.

## What a player sees
- English: two lines change. "Brilliant!" with three or four finders: "Ana and Ben and Cy" → "Ana, Ben and Cy". Two or more shields: "your next block blocks are canceled" → "your next 2 blocks are canceled". Two Battle Tower lines are worded for any number of lives and show the same at today's 2.
- New: when a sheet you tapped open can't load its words (Purchases, a trade, a pawn's etchings, the Welcome Chest), it says "This screen didn't load", with Try again and Close. Try again asks for the words by another address, since an older browser (Safari too) never asks for a failed file twice, and doesn't reload the page.
- Other languages: a longer label gets smaller letters and keeps the English box.
- Still English: what the server sends, names (bosses, champions, items, crates, boards), characters' speech, the tutorials' lines, the Handbook and the legal pages, challenges, the profile's "Wearing" tiles, admin tools.

## Changed checks (old → new)
- `e2e/languages.spec.ts` (guards Eric's languages rule; his yes, Dec 23): Settings and Handbook → 56 screens, a test a screen. `?lang=` always → `&lang=` when the address has a `?`. A screen has 5 s to be drawn → 40. New: the guest account is made before the page opens, the page's clock is held, and a screen with no translation yet is opened once in English for missing words. The list of long texts: every text → the ones the screen showed. Sizes, slack and what counts as a miss are the same.
- `handbook.test.ts`: the Weekly Cup's rules link read from the page's code → from its word file.
- `landing.spec.ts`: the slides' names and lines read from the code → written out in the test.
- `coin-screen`, `account-load`, `paid-watch`, `buy-odds`, `key-buy`, `bonus-crate`, `squads-reward-line`, `squads-view`, `public-profile`: a constant → its key's words, the same text.
- `claw`, `colosseum`, `alfil`, `hopper`, `smudgy-wired`, `tower-floor`, `town-bots`, `town-load-steps`, `town-shop`, `shop-room`, `dungeon-gate`, `dungeon-santa-fight`, `dungeon-snowman`, `dungeon-tokens`, `crate-banner.spec`, `tower-party.spec`, `town-looks.spec`: the same English, read from its new place.
- `tower.test.ts`: `livesWords`, `ordinal` and `livesMean` are gone with their checks; the clerk's sentences are checked whole for 0, 1, 2, 3 and 12 lives (above 2, "three times … The fourth loss" → "3 times … Loss 4"). Core's `tower-shop.test.ts` checks the wait as data; `tower-words.test.ts` checks its sentences.
- New: `i18n-vars` (each text gets the values its `{name}`s need), three tests in `install.spec` (words that won't load, one as an older browser), `i18n-told`, `boss-told`, `town-told`, `shop-words`, `tower-words`, and more in `i18n.test.ts`: every text kept in core is the same in the word files.

## Lane
Full (`account.ts` and `payments.ts`, words only), with an independent review.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsLyUaDAsumS4WHQGV
