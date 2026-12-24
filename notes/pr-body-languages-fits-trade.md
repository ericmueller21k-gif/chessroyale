# Languages: trade's two-color names, and the color chips

The follow-up to #1788. On a trade's card, a name like "Красный и Жёлтый" took a second row and made the item's picture smaller.

- **Trade cards:** in another language, the color and the purity keep the rows the English takes. Longer words run on as one text, then get
  smaller (`useFitRows`, at least 8 px), and stay at least 3 px from the card's border. The picture stays where English has it.
- **Color chips on a crate's page:** a longer word may take 2 px of the gap after its dot and 4 px of the chip's padding (`Fit`'s new `room`).
  No chip is wider than in English.

**Player-visible changes:** none in English. In other languages, a trade card's picture no longer gets smaller for a long color name, and the
color chips' words are a little bigger.

**How it was checked**
- English before and after, on both trade screens and a crate's page at all 8 key sizes: the same pictures, but for a held card's grey that differs by one shade.
- The 14 longest color pairs in German, French, Brazilian Portuguese, Russian and Spanish, at 320 px and all 8 key sizes, in an offered card and in the locker,
  held and not: at least 3 px from the border everywhere. All keep the English rows except two Russian pairs on a held card at 320 px (about 2 px over).
- The boxes guard from `claude/languages-guard-neighbor`, run privately: only Spanish "Intercambiable el …" is left, whose short word stays.
- 130 unit tests, and the trade e2e tests on the final code. Not seen in Safari.

**Accepted under 9 px (the director's call):** Красный, Vermelho and Перламутр, 8.3 to 8.6 px on the chips, 8 px or more on a card.
A few other pairs reach 8.5 to 8.75 px on a phone.

**Changed checks:** none. No new check either: the languages aren't on main yet, and the guard already opens these screens for each one that lands.

**Lane:** targeted.

Decision: `docs/decisions/2026-12-24-languages-fits-trade.md`. Area page: `docs/areas/languages.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuT9cLLS9aHGyt4Bof
