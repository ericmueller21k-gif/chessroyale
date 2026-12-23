# The shop's words are in the app, held to core's

Dec 23, 2026. The shop's screens took many lines from core, which the server and the Handbook use too.

- **Core keeps its English; the app has its own keys.** Core can't load translations, and the server answers in English. A unit test
  (`shop-words.test.ts`) fails when a price, odds or purchase line differs between the two.
- **Names stay in English:** items and their descriptions, crates, boards, champions and bosses. The walrus's line at the Forge is a
  character's speech, so it stays too.
- **Left in English:** lines the server sends, admin-only tools, and parts of the shop that are switched off.
- **`{boss}` in "why can't I open it"** is "Babur's" in English and the bare name elsewhere: other languages say whose in the sentence.
- **No space before "%" in any language.** French, German and Russian write one, and it made every odds chip bigger than its English.
