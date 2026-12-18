## Crates tab redesign: the treasure shelf on purple (or blue), the scoreboard on top

Eric's pick (Dec 6): mockup C with B's purple page and B's scoreboard, the headings and scoreboard centered, the "!" in the coins pill,
and "More crates" / "Show unowned" pulled in from the sides; both backgrounds built so he can compare them on his phone.
Decision: `docs/decisions/2026-12-06-crates-tab-build.md`. Builds on `claude/boss-crate-looks` (merged in).

### What changed
- `Crates.tsx`: `CratesScore` (keys, coin boost, bonus level-ups) replaces "Keys × N", "Crates × N" and the two boost lines. The token
  counts lose their "×". The tokens' line, the "Check Show unowned" line and the paragraph about keys are gone. The gambling ring is
  rendered through a portal into the shop's head. The list carries `crates-tab crates-bg-<purple|blue>`.
- `settings.ts`: `CRATES_TAB.background` ("purple"); `?cratesbg=blue|purple` overrides it.
- `styles.css`: the tab's look (a fixed background layer, the scoreboard, the plank and badges, centered headings, the ring's place in the
  pill). The old boost-line and paragraph rules are removed.
- `BoostCrate.tsx`: `BoostStock` removed (its cells are in `CratesScore`).

### What players see
- The Crates tab sits on a purple pixel-check page (night colors in dark mode), or the crate room's blue with `?cratesbg=blue`.
- An orange-to-purple scoreboard at the top: Keys, Coin boost ("Off" greyed, or its minutes) and Bonus level-ups.
- "Ready to open" and "Boss tokens" are centered; tokens stand on a wooden plank with red count badges.
- The red "!" is inside the coins pill at its right end. It opens the same message.
- "More crates" and "Show unowned" sit in from the page's sides.
- Fewer words: the explanation lines are gone. The crate rows and the admin grants are unchanged.

### Checks changed (old → new)
- `shop.spec.ts`, boss tokens: `getByText("Keys × 0/1")` → `getByTestId("keys-stat") b` has "0"/"1"; Babur's cell contains "× 0/3/4" →
  its `.token-count` is "0"/"3"/"4".
- `shop.spec.ts`, the coin boost: `boost-line` / `crate-bonus-line` text "Coin boost: off", "Crate bonus: none", "Crate bonus: 5 level-ups
  left", "Coin boost: x2.5 coins · 120 min of play left" → the same strings as the cells' `title`, plus the card's numbers ("Off", "5",
  "120 min"). The box-doesn't-move check is unchanged.
- `shop.spec.ts`, **"Show unowned (Dec 2)"** (guards Eric's Show unowned exception in eric.md): the check that the line reads "Check Show
  unowned to see the crates you don't have." and is gone when ticked → removed, with the line. Eric's pick of the mockup that drops it is
  the OK; eric.md notes it. The title loses "and one line points to the box".
- `shop.spec.ts`, the Crate Key's buy: `getByText("Keys × 1")` → the keys cell's number "1".
- `xp-rewards.spec.ts`: "Keys × 0"/"Keys × 100" → the keys cell's number; "Crates × 1" → removed (the Winter row's "You have 1" stays).
- `crate-banner.spec.ts`, the gambling ring (guards the Nov 1 warning): `near("the Crates tab", ".crate-stock")` → `.crates-score`; on
  the tab, "at the right of the page's column" → at the right of the coins pill (within 12 px of its right edge). A crate's page is unchanged.
  `getByText("Keys × 1")` → the keys cell's number.
- `welcome-crate.spec.ts`: `.crates-more .no-boss-crates` visible → the "Show unowned" checkbox visible.
- **Added** to `shop.spec.ts`: "the Crates tab's backgrounds (Dec 6)": `?cratesbg=purple` vs `blue` changes the background layer's paint
  and no box (head, pill, tabs, every section, the ring); the ring sits inside the coins pill, past its "+", within 10 px of its right
  end; on the Shop tab there's no ring and the pill is the same box.

### Tests
- `npm run typecheck`: passes. Unit tests (`npx vitest run packages/app packages/core`): 280 files, 4029 tests, all passed.
- e2e locally (`shop`, `crate-banner`, `welcome-crate`, `xp-rewards`; phone and desktop, 2 workers): 67 passed (14.7 min). The
  rest of what `ci-select` picks (styles.css pulls in the layout specs: 29 spec files) is left to CI.
- After that run, one CSS-only change: on blue, the computer's friends and chat column takes dark mode's text colors too (it was
  dark text on the blue). It sizes nothing.

### Found by the sheets, already there before this PR
- At the 900 × 700 window, the shop screen (every tab, the Shop tab too) starts 170 px in and is 900 px wide, so it runs 170 px past the
  window's right edge (`scrollWidth` 1070 against 900). The Crates tab only shows it. Left for a front-door fix.

### Sheets (every key size)
- `docs/crates-tab-build/purple-full.png`: purple, with Beta × 10, Mythic × 3, Big Boy's Boss Crate × 1 (1 bonus).
- `docs/crates-tab-build/blue-full.png`: the same on blue (`?cratesbg=blue`).
- `docs/crates-tab-build/purple-empty.png`: nothing to open.
- `docs/crates-tab-build/dark-phone.png`: dark mode, phone (390 × 844).
- Made with a throwaway spec (an admin account given those crates in the local database, then `sizesSheet` from
  `scripts/key-sizes.mjs`); not committed.

Lane: targeted (a screen and its tests; no stored data, money or protocol). `boostLine` / `crateBonusLine` in core are only read
now (as titles), unchanged. `claude/mythic-open-fix` also changes `Crates.tsx`, `crate-banner.spec.ts` and `settings.ts`: whichever
merges second may need a small merge.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
