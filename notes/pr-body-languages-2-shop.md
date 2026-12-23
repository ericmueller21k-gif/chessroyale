# Languages, part 2, job 3: the shop's words in t()

The shop, champions, crates and their openings, the Locker, the Welcome Chest, coins and purchases, trades, scoresheets and the Forge now
take their words from `i18n/` (604 texts in seven areas). There are no translations yet. Based on `claude/languages-2-base`: merge that first.

**Player-visible changes:** none in English. Every one of these screens was compared with the base at all 8 key sizes, element by element
(words, labels and boxes). The only differences were random order numbers, refund times and live games.

**How it stays right**
- `shop-words.test.ts` (new) holds each price, odds and purchase line to core's, word for word.
- The guard has an entry for each of 26 shop screens (`e2e/languages-shop.ts`), each its own test. A screen with no translation yet is
  opened once in English, to catch words that aren't loaded.
- The Welcome Chest's entry already runs in translated languages. It found the space French and Russian put before "%" growing the odds
  chips, so percentages have no space in any language.

**Left in English:** names (103 items and their descriptions, 6 smileys, crates, 16 boards, 29 shop items, 35 bosses, champions), lines the
server sends, the walrus's speech, art lettering, admin tools, and shop parts that are switched off.

**Checks changed (old → new); every expected text is the same**
- `coin-screen.test.ts`: five texts read from `COIN_WORDS.x` → read from `t("coins.x")`.
- `bonus-crate`, `welcome-rows`, `hunchess-rides`: load the words first. No check changed.
- `e2e/languages.spec.ts` (guards Eric's Dec 18 rule): its test and what it checks stay. Added: a test a shop screen, `open` steps, and an
  address that already has a `?`.

**Lane:** the impact map says full (`account.ts` and `payments.ts` changed, words only). The director decides.
**Conflicts to expect:** `languages-2-places` (`claw/index.ts`, `TownPage.tsx`: keep the longer word lists; the area page; the guard spec),
`languages-2-matches` (`areas.json`, the guard spec), `shop-odds` (Shop, ChampionBuy, Coins, Forge, `payments.ts`) and
`bonus-crate-opens` (Crates, CrateOpenStage, its test). New lines those two add need keys in `i18n/`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrLBaXVJDSke5xh2sQ
