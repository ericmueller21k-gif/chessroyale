# Languages: room for longer words in the shop's screens

Many shop labels had a short, odd word in other languages because the right one was too long. Now the box keeps its English size and the
longer word fits in it, on the shop, crates, odds, champions, Locker, trades, scoresheets, item cards, Welcome Chest, Forge, quests and profile.

- **`Fit`:** a longer word first takes up to half of the box's padding, then gets smaller. `hold` keeps a tag or chip at its English width,
  `hold="least"` only stops it from getting narrower. `asEnglish()` gives the English of a text put together in code. In English it measures nothing.
- **Odds columns:** each gem is as wide as its English name. A longer name takes the free space beside it, and shrinks only where two would touch (`useFitRow`).
- The translations themselves don't change here. The list of words that fit now went to the director for the translators.

**Player-visible changes:** none in English. In other languages, longer labels stay inside their boxes. `Fit`'s padding rule applies everywhere it's used.

**How it was checked**
- English before and after, 34 screens at all 8 key sizes, on main's c0f22471b: every label in the same place. What still differs is
  loading or random art (the checkout, the Locker's pictures, coins still loading). #1784 was merged in after that comparison.
- The boxes guard as it is on `claude/languages-guard-neighbor` (0604bd13c), run privately on the shop's screens with the longer words in German, Russian,
  Brazilian Portuguese, French and Spanish. What it still finds: a trade's two-word colors, and a few words the translators need to change (listed for them).
- 210 unit tests in 16 files, and 22 e2e tests of the touched screens (scoresheets, Welcome Crate, XP rewards, trades, parts of shop, champions and profile).
- By eye in German and Russian at 360 px, 440 x 786 and 1886 x 959. Stills at every key size: branch `stills/languages-fits-shop`.
- **Not seen in Safari:** there is no Safari here, so nobody has looked at `hold` on an iPhone yet.

**Left as it is:** a trade tile's color name in two words still takes a second row and the picture gives the room.

**Changed checks:** none changed or removed. `i18n.test.ts` gains one check: `asEnglish` answers in English and puts the language back, also after an error.

**Lane:** targeted.

Decision: `docs/decisions/2026-12-24-languages-fits-shop.md`. Area page: `docs/areas/languages.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuT9cLLS9aHGyt4Bof
